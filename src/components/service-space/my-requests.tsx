"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"

import { useAccount } from "@/components/account/account-provider"
import { ServiceIcon } from "@/components/services/service-icon"
import { LoadFailure } from "@/components/load-failure"
import { ACTIVITY_CHANGED_EVENT } from "@/lib/activity/types"
import { onReturn } from "@/lib/on-return"
import { fetchAgain } from "@/lib/read-again"
import { findService, serviceName, serviceSpacePath } from "@/lib/services/catalogue"
import { isFinished } from "@/lib/services/status"
import type { MyServiceRequest } from "@/lib/services/thread"
import { cn } from "@/lib/utils"
import { whenOf } from "./format"
import { lastLine, requestSubject } from "./request-words"
import { ServiceStatusBadge } from "./status-badge"
import { setServiceUpdates } from "./updates"

const REFRESH_MS = 60_000

/** The last list in this browser tab, per person, so coming back here shows it at once. */
let kept: { userId: string; requests: MyServiceRequest[] } | null = null

/** On the Services page, what the signed-in person has asked for. Nothing for anyone else. */
export function MyServiceRequests() {
  const { account, refreshAccount } = useAccount()
  const userId = account.status === "signed-in" ? account.user.id : null
  const [requests, setRequests] = useState<MyServiceRequest[] | null>(() => (kept && kept.userId === userId ? kept.requests : null))
  const [error, setError] = useState<string | null>(null)
  const sequence = useRef(0)

  const load = useCallback(async () => {
    if (!userId) return
    const id = ++sequence.current
    try {
      const response = await fetchAgain("/api/workspace/services", { cache: "no-store", credentials: "same-origin" })
      const body = (await response.json().catch(() => null)) as { requests?: MyServiceRequest[]; message?: string } | null
      if (id !== sequence.current) return
      if (response.status === 401) refreshAccount()
      if (!response.ok || !body?.requests) return setError(body?.message ?? "Your requests could not be loaded. Try again.")
      kept = { userId, requests: body.requests }
      setRequests(body.requests)
      setServiceUpdates(body.requests.filter((request) => request.unread).length)
      setError(null)
    } catch {
      if (id === sequence.current) setError("Your requests could not be loaded. Check your connection and try again.")
    }
  }, [userId, refreshAccount])

  useEffect(() => {
    const first = window.setTimeout(() => void load(), 0)
    const timer = window.setInterval(() => document.visibilityState === "visible" && void load(), REFRESH_MS)
    const changed = () => void load()
    window.addEventListener(ACTIVITY_CHANGED_EVENT, changed)
    const stop = onReturn(changed)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(timer)
      window.removeEventListener(ACTIVITY_CHANGED_EVENT, changed)
      stop()
      // eslint-disable-next-line react-hooks/exhaustive-deps -- cancels whatever is still loading
      sequence.current++
    }
  }, [load])

  const open = requests?.filter((request) => !isFinished(request.status)) ?? []
  const finished = requests?.filter((request) => isFinished(request.status)) ?? []
  if (!userId || (!error && !open.length && !finished.length)) return null

  return (
    <div className="flex max-w-2xl min-w-0 flex-col gap-6">
      {error ? <LoadFailure onRetry={() => void load()}>{error}</LoadFailure> : null}
      {open.length ? <RequestList title="Open requests" requests={open} /> : null}
      {finished.length ? <RequestList title="Finished" requests={finished} /> : null}
    </div>
  )
}

function RequestList({ title, requests }: { title: string; requests: MyServiceRequest[] }) {
  const id = title.toLowerCase().replace(/\s/g, "-")
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="section-heading">
        {title}
      </h2>
      <ul className="divide-y overflow-hidden rounded-xl bg-card ring-1 ring-border">
        {requests.map((request) => (
          <li key={request.id}>
            <RequestRow request={request} />
          </li>
        ))}
      </ul>
    </section>
  )
}

function RequestRow({ request }: { request: MyServiceRequest }) {
  const subject = requestSubject(request)
  const at = request.last?.at ?? request.activeAt
  return (
    <Link
      href={serviceSpacePath(request.id)}
      className="flex gap-3 px-4 py-3 outline-none transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
    >
      <span aria-hidden="true" className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <ServiceIcon name={findService(request.slug)?.icon ?? "IconShieldCheck"} className="size-5" />
      </span>
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="flex items-baseline gap-2">
          <span className="min-w-0 flex-1 truncate text-sm font-medium">{serviceName(request.slug)}</span>
          <time dateTime={at} className="shrink-0 text-xs text-muted-foreground tabular-nums">
            {whenOf(at)}
          </time>
        </span>
        {subject ? <span className="truncate text-sm text-muted-foreground">{subject}</span> : null}
        <span className="mt-1.5 flex min-w-0 items-center gap-2">
          <ServiceStatusBadge status={request.status} side="customer" />
          <span className={cn("min-w-0 flex-1 truncate text-xs", request.unread ? "font-semibold text-foreground" : "text-muted-foreground")}>
            {lastLine(request.last, request.status, "customer")}
          </span>
          {request.unread ? (
            <span className="size-2 shrink-0 rounded-full bg-primary">
              <span className="sr-only">New</span>
            </span>
          ) : null}
        </span>
      </span>
    </Link>
  )
}
