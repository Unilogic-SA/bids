"use client"

import { useCallback, useEffect, useRef, useState } from "react"

import { ACTIVITY_CHANGED_EVENT } from "@/lib/activity/types"
import { onReturn } from "@/lib/on-return"
import { fetchAgain } from "@/lib/read-again"
import type { ServiceSide } from "@/lib/services/status"
import { earlierThan, latestAt, mergeMessages, pollDelay, type ServiceMessage, type ServiceThread } from "@/lib/services/thread"

import type { FileHref } from "./files"

export type OutgoingFile = { path: string; name: string; mime: string; size: number }
export type Outgoing = { clientId: string; body: string; files: OutgoingFile[]; at: string; failed: string | null }
export type UploadTicket = { ok: true; path: string; url: string; type: string } | { ok: false; message: string }
export type SendResult = { ok: true; message: ServiceMessage } | { ok: false; message: string }

/** How one side reaches its own server: the customer's API, or the admin's guarded actions. */
export type SpaceTransport = {
  side: ServiceSide
  requestId: string
  /** Answers a ServiceThread; takes `after` and `before`. */
  threadUrl: string
  fileHref: FileHref
  send: (message: { clientId: string; body: string; files: { path: string; name: string }[] }) => Promise<SendResult>
  upload: (file: { name: string; size: number }) => Promise<UploadTicket>
  markRead: () => Promise<unknown>
  /** Emails the other side if they still haven't seen what was sent. */
  nudge: () => Promise<unknown>
  /** Only the team can change or take back what was written. */
  editMessage?: (message: { messageId: string; body: string }) => Promise<{ ok: true; body: string } | { ok: false; message: string }>
  deleteMessage?: (message: { messageId: string }) => Promise<{ ok: true } | { ok: false; message: string }>
}

export type ChangeResult = { ok: true } | { ok: false; message: string }

/** Long enough that someone in the conversation would have seen it. */
const NUDGE_AFTER_MS = 150_000
const NO_ANSWER = "Your message could not be sent. Check your connection and try again."

const NOT_CONFIRMED = "This didn’t finish sending."

/** What hasn't arrived yet, kept for this tab so leaving the page doesn't lose it. */
const outboxKey = (side: ServiceSide, requestId: string) => `openbids:service-outbox:${side}:${requestId}`
function readOutbox(key: string): Outgoing[] {
  try {
    const items: unknown = JSON.parse(sessionStorage.getItem(key) ?? "[]")
    return Array.isArray(items) ? items : []
  } catch {
    return []
  }
}
function keepOutbox(key: string, items: Outgoing[]) {
  try {
    if (items.length) sessionStorage.setItem(key, JSON.stringify(items))
    else sessionStorage.removeItem(key)
  } catch {
    /* Unsent messages just won't survive leaving the page. */
  }
}

/** A connection that went quiet counts as failed, so it can't hold up what comes after it. */
const GIVE_UP_AFTER_MS = 30_000
function inTime<T>(work: Promise<T>): Promise<T> {
  let timer: number | undefined
  const late = new Promise<never>((_, reject) => {
    timer = window.setTimeout(() => reject(new Error("timeout")), GIVE_UP_AFTER_MS)
  })
  return Promise.race([work, late]).finally(() => window.clearTimeout(timer))
}

type LoadError = { message: string; signedOut: boolean; missing: boolean }

/**
 * A conversation, kept current while it is on screen: it looks for new
 * messages often while people are talking and rarely when it is quiet. What you
 * send shows at once and can be tried again if it doesn't arrive; sending twice
 * never adds it twice, because the message carries its own id.
 */
export function useServiceThread(transport: SpaceTransport, initial: ServiceThread | null, reading = true) {
  const { side, threadUrl } = transport
  const storageKey = outboxKey(side, transport.requestId)
  const [thread, setThread] = useState(initial)
  const [error, setError] = useState<LoadError | null>(null)
  const [outbox, showOutbox] = useState<Outgoing[]>([])
  const unsent = useRef<Outgoing[]>([])
  const [loadingEarlier, setLoadingEarlier] = useState(false)
  const [earlierFailed, setEarlierFailed] = useState(false)
  const current = useRef(initial)
  const transportRef = useRef(transport)
  const activity = useRef(0)
  const nudge = useRef<number | undefined>(undefined)
  const alive = useRef(true)
  const queue = useRef<Promise<void>>(Promise.resolve())

  useEffect(() => {
    transportRef.current = transport
  }, [transport])
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      window.clearTimeout(nudge.current)
    }
  }, [])

  const setOutbox = useCallback(
    (change: (items: Outgoing[]) => Outgoing[]) => {
      const items = change(unsent.current)
      if (items === unsent.current) return
      unsent.current = items
      keepOutbox(storageKey, items)
      showOutbox(items)
    },
    [storageKey]
  )

  // What was still unsent the last time this page was left can be tried again.
  // It keeps its id, so one that did arrive after all is never added twice.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const known = new Set([...(current.current?.messages ?? []), ...unsent.current].map((message) => message.clientId))
      const left = readOutbox(storageKey).filter((item) => !known.has(item.clientId))
      if (left.length) setOutbox((items) => [...left.map((item) => ({ ...item, failed: item.failed ?? NOT_CONFIRMED })), ...items])
    })
    return () => cancelAnimationFrame(frame)
  }, [storageKey, setOutbox])

  const accept = useCallback((next: ServiceThread, place: "all" | "new" | "older") => {
    const before = current.current
    // Older messages go first, so ones stored in the same instant stay in order.
    const messages = !before
      ? next.messages
      : place === "older"
        ? mergeMessages(next.messages, before.messages)
        : mergeMessages(before.messages, next.messages)
    if (before && messages.at(-1) !== before.messages.at(-1)) activity.current = Date.now()
    const merged = { ...next, messages, earlier: place === "new" && before ? before.earlier : next.earlier }
    current.current = merged
    setThread(merged)
    const arrived = new Set(messages.map((message) => message.clientId))
    setOutbox((items) => (items.some((item) => arrived.has(item.clientId)) ? items.filter((item) => !arrived.has(item.clientId)) : items))
  }, [setOutbox])

  const read = useCallback(
    async (query: string, signal?: AbortSignal) => {
      const response = await inTime(fetchAgain(`${threadUrl}${query}`, { cache: "no-store", credentials: "same-origin", signal }))
      if (response.ok) return (await response.json()) as ServiceThread
      const body = (await response.json().catch(() => null)) as { message?: string } | null
      throw Object.assign(new Error(body?.message || "This conversation could not be loaded. Try again."), { status: response.status })
    },
    [threadUrl]
  )

  const refresh = useCallback(
    async (signal?: AbortSignal) => {
      const since = current.current ? latestAt(current.current.messages) : null
      try {
        const next = await read(since ? `?after=${encodeURIComponent(since)}` : "", signal)
        if (!alive.current || signal?.aborted) return
        accept(next, since ? "new" : "all")
        setError(null)
      } catch (cause) {
        if (!alive.current || signal?.aborted) return
        const status = (cause as { status?: number }).status
        // A missed check while the conversation is open is not worth a message; the next one catches up.
        if (current.current && status !== 401 && status !== 404) return
        setError({
          message: cause instanceof Error && status ? cause.message : "You seem to be offline. Check your connection and try again.",
          signedOut: status === 401,
          missing: status === 404,
        })
      }
    },
    [accept, read]
  )

  // Looks for new messages while the page is in view, and straight away on coming back.
  useEffect(() => {
    const controller = new AbortController()
    let timer: number | undefined
    activity.current = Date.now()
    const schedule = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(async () => {
        if (document.visibilityState === "visible") await refresh(controller.signal)
        if (!controller.signal.aborted) schedule()
      }, pollDelay(Date.now() - activity.current))
    }
    const first = current.current ? undefined : window.setTimeout(() => void refresh(controller.signal), 0)
    schedule()
    const stop = onReturn(() => {
      activity.current = Date.now()
      void refresh(controller.signal)
      schedule()
    })
    return () => {
      controller.abort()
      window.clearTimeout(first)
      window.clearTimeout(timer)
      stop()
    }
  }, [refresh])

  // Read, once the other side's latest message is on screen.
  const lastOther = side === "customer" ? (thread?.request.lastTeamAt ?? null) : (thread?.request.lastCustomerAt ?? null)
  const marked = useRef(side === "customer" ? (initial?.request.customerReadAt ?? null) : null)
  useEffect(() => {
    if (!thread || !lastOther || !reading) return
    const seen = marked.current ?? (side === "customer" ? thread.request.customerReadAt : null)
    if (seen && Date.parse(seen) >= Date.parse(lastOther)) return
    const mark = () => {
      if (document.visibilityState !== "visible") return
      document.removeEventListener("visibilitychange", mark)
      marked.current = lastOther
      transportRef.current
        .markRead()
        // The badges on the bell and in the menu catch up.
        .then(() => window.dispatchEvent(new Event(ACTIVITY_CHANGED_EVENT)))
        .catch(() => {
          // Tried again with the next message, or the next visit.
          marked.current = seen
        })
    }
    document.addEventListener("visibilitychange", mark)
    mark()
    return () => document.removeEventListener("visibilitychange", mark)
  }, [thread, lastOther, reading, side])

  // They answered, so there's nothing to remind them about.
  useEffect(() => window.clearTimeout(nudge.current), [lastOther])

  const deliver = useCallback(
    async (item: Outgoing) => {
      activity.current = Date.now()
      const result = await inTime(
        transportRef.current.send({ clientId: item.clientId, body: item.body, files: item.files.map(({ path, name }) => ({ path, name })) })
      ).catch((): SendResult => ({ ok: false, message: NO_ANSWER }))
      if (!alive.current) {
        if (result.ok) keepOutbox(storageKey, readOutbox(storageKey).filter((entry) => entry.clientId !== item.clientId))
        return
      }
      if (!result.ok) {
        setOutbox((items) => items.map((entry) => (entry.clientId === item.clientId ? { ...entry, failed: result.message } : entry)))
        return
      }
      const now = current.current
      if (now) accept({ ...now, messages: [result.message] }, "new")
      window.clearTimeout(nudge.current)
      nudge.current = window.setTimeout(() => void transportRef.current.nudge().catch(() => undefined), NUDGE_AFTER_MS)
      // Picks up a status the message may have changed.
      void refresh()
    },
    [accept, refresh, setOutbox, storageKey]
  )

  // One at a time, so messages arrive in the order they were written.
  const enqueue = useCallback(
    (item: Outgoing) => {
      queue.current = queue.current.then(() => deliver(item)).catch(() => undefined)
    },
    [deliver]
  )

  const send = useCallback(
    (body: string, files: OutgoingFile[]) => {
      const item: Outgoing = { clientId: crypto.randomUUID(), body: body.trim(), files, at: new Date().toISOString(), failed: null }
      setOutbox((items) => [...items, item])
      enqueue(item)
    },
    [enqueue, setOutbox]
  )
  const retry = useCallback(
    (item: Outgoing) => {
      setOutbox((items) => items.map((entry) => (entry.clientId === item.clientId ? { ...entry, failed: null } : entry)))
      enqueue(item)
    },
    [enqueue, setOutbox]
  )
  const discard = useCallback((item: Outgoing) => setOutbox((items) => items.filter((entry) => entry.clientId !== item.clientId)), [setOutbox])

  /** `beforeShown` runs just before the older messages go in above the ones on screen. */
  const loadEarlier = useCallback(async (beforeShown?: () => void) => {
    const first = current.current?.messages[0]
    if (!first) return
    setLoadingEarlier(true)
    setEarlierFailed(false)
    try {
      const next = await read(`?before=${encodeURIComponent(earlierThan(first))}`)
      if (!alive.current) return
      beforeShown?.()
      accept(next, "older")
    } catch {
      if (alive.current) setEarlierFailed(true)
    } finally {
      if (alive.current) setLoadingEarlier(false)
    }
  }, [accept, read])

  /** Changes one message on screen as soon as the server has it. */
  const change = useCallback((id: string, update: (message: ServiceMessage) => ServiceMessage | null) => {
    const now = current.current
    if (!now) return
    const messages = now.messages.flatMap((message) => {
      if (message.id !== id) return [message]
      const next = update(message)
      return next ? [next] : []
    })
    const next = { ...now, messages }
    current.current = next
    setThread(next)
  }, [])

  const editMessage = useCallback(
    async (messageId: string, body: string): Promise<ChangeResult> => {
      const edit = transportRef.current.editMessage
      if (!edit) return { ok: false, message: "Messages can’t be edited here." }
      const result = await inTime(edit({ messageId, body })).catch(() => ({ ok: false as const, message: NO_ANSWER }))
      if (result.ok) change(messageId, (message) => ({ ...message, body: result.body }))
      return result.ok ? { ok: true } : result
    },
    [change]
  )
  const deleteMessage = useCallback(
    async (messageId: string): Promise<ChangeResult> => {
      const remove = transportRef.current.deleteMessage
      if (!remove) return { ok: false, message: "Messages can’t be deleted here." }
      const result = await inTime(remove({ messageId })).catch(() => ({ ok: false as const, message: NO_ANSWER }))
      if (result.ok) change(messageId, () => null)
      return result
    },
    [change]
  )

  return { thread, error, outbox, send, retry, discard, refresh, loadEarlier, loadingEarlier, earlierFailed, editMessage, deleteMessage }
}

export type ServiceThreadState = ReturnType<typeof useServiceThread>
