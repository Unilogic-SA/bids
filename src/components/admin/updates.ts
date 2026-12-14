"use client"

import { useEffect, useSyncExternalStore } from "react"

import { onReturn } from "@/lib/on-return"

/** What waits for the team, for the badges in the admin menus: requests without a reply, and unread feedback. */
export type Waiting = { requests: number; feedback: number }
const NOTHING: Waiting = { requests: 0, feedback: 0 }
let waiting = NOTHING
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
function setWaiting(next: Partial<Waiting>) {
  const merged = { ...waiting, ...next }
  if (merged.requests === waiting.requests && merged.feedback === waiting.feedback) return
  waiting = merged
  listeners.forEach((listener) => listener())
}
export const useWaiting = () => useSyncExternalStore(subscribe, () => waiting, () => NOTHING)
export const useWaitingRequests = () => useWaiting().requests

/** "3 waiting for a reply", for people who can't see the number. */
export const waitingWords = (kind: keyof Waiting, count: number) => (kind === "requests" ? `${count} waiting for a reply` : `${count} new`)

/** Ask for the numbers again, such as after a reply. */
const CHANGED = "openbids:admin-requests-changed"
export const requestsChanged = () => window.dispatchEvent(new Event(CHANGED))

const EVERY_MS = 60_000

/** Keeps the numbers current while admin is open and in view. */
export function useWatchRequests() {
  useEffect(() => {
    let live = true
    const look = async () => {
      if (document.visibilityState !== "visible") return
      try {
        const response = await fetch("/admin/requests/waiting", { cache: "no-store", credentials: "same-origin" })
        const body = response.ok ? ((await response.json()) as { waiting?: number; feedback?: number | null }) : null
        if (live && typeof body?.waiting === "number") setWaiting({ requests: body.waiting, ...(typeof body.feedback === "number" ? { feedback: body.feedback } : null) })
      } catch {
        // The badges keep their last numbers.
      }
    }
    const first = window.setTimeout(look, 0)
    const timer = window.setInterval(look, EVERY_MS)
    const stop = onReturn(look)
    window.addEventListener(CHANGED, look)
    return () => {
      live = false
      window.clearTimeout(first)
      window.clearInterval(timer)
      window.removeEventListener(CHANGED, look)
      stop()
    }
  }, [])
}
