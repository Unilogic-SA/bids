"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"

import { useAccount } from "@/components/account/account-provider"
import { PageBody, PageHeader, PAGE_CONTAINER } from "@/components/page-header"
import { ServiceCard } from "@/components/services/service-card"
import { ServiceIcon } from "@/components/services/service-icon"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { ACTIVITY_CHANGED_EVENT } from "@/lib/activity/types"
import { authPageHref } from "@/lib/auth/redirects"
import { onReturn } from "@/lib/on-return"
import { fetchAgain } from "@/lib/read-again"
import { findService, MY_SERVICES_PATH, serviceName, SERVICES, serviceSpacePath } from "@/lib/services/catalogue"
import { isFinished } from "@/lib/services/status"
import type { MyServiceRequest } from "@/lib/services/thread"
import { cn } from "@/lib/utils"
import { whenOf } from "./format"
import { lastLine, requestSubject } from "./request-words"
import { ServiceStatusBadge } from "./status-badge"
import { setServiceUpdates } from "./updates"

const TITLE = "Services"
const LEAD = "Ask for help with a tender or your compliance. Each request has its own space for messages, quotes and files."
const REFRESH_MS = 60_000

/** The last list in this browser tab, per person, so coming back here shows it at once. */
let kept: { userId: string; requests: MyServiceRequest[] } | null = null

/** The customer's home for services: what they've asked for, and what they can ask for. */
export function ServicesHome() {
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
      if (!response.ok || !body?.requests) return setError(body?.message ?? "Your requests could not be loaded. Please retry.")
      kept = { userId, requests: body.requests }
      setRequests(body.requests)
      setServiceUpdates(body.requests.filter((request) => request.unread).length)
      setError(null)
    } catch {
      if (id === sequence.current) setError("Your requests could not be loaded. Check your connection and retry.")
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

  if (account.status === "loading") return <ServicesHomeSkeleton />
  if (account.status !== "signed-in")
    return (
      <main className={cn(PAGE_CONTAINER, "py-8")}>
        <Empty className="items-start justify-start gap-4 px-0 text-left">
          <EmptyHeader className="max-w-xl items-start gap-2">
            <EmptyTitle className="text-xl font-semibold md:text-2xl">Your services</EmptyTitle>
            <EmptyDescription className="text-sm leading-6">
              {account.status === "unavailable" ? account.message : "Sign in to follow your requests and message us."}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent className="flex-row flex-wrap items-start">
            {account.status === "unavailable" ? (
              <Button type="button" onClick={() => refreshAccount()}>
                Try again
              </Button>
            ) : (
              <Button asChild>
                <Link href={authPageHref("/sign-in", MY_SERVICES_PATH)}>Sign in</Link>
              </Button>
            )}
            <Button asChild variant="outline">
              <Link href="/services">See our services</Link>
            </Button>
          </EmptyContent>
        </Empty>
      </main>
    )
  if (!requests && !error) return <ServicesHomeSkeleton />

  const open = requests?.filter((request) => !isFinished(request.status)) ?? []
  const finished = requests?.filter((request) => isFinished(request.status)) ?? []
  const any = open.length + finished.length > 0

  return (
    <main className="w-full min-w-0">
      <PageHeader title={TITLE} description={LEAD} />
      <PageBody className="flex flex-col gap-6 space-y-0">
        {error ? (
          <Alert variant="destructive">
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
              {error}
              <Button type="button" size="sm" variant="outline" onClick={() => void load()}>
                Try again
              </Button>
            </AlertDescription>
          </Alert>
        ) : null}
        <div className={cn("grid items-start gap-x-6 gap-y-8", any && "lg:grid-cols-[minmax(0,1fr)_22rem]")}>
          {any ? (
            <div className="flex min-w-0 flex-col gap-6">
              {open.length ? <RequestList title="Open requests" requests={open} /> : null}
              {finished.length ? <RequestList title="Finished" requests={finished} /> : null}
            </div>
          ) : null}
          <section aria-labelledby="offers" className="flex min-w-0 flex-col gap-3">
            <h2 id="offers" className="text-sm font-semibold">
              {any ? "Ask for something new" : "What do you need help with?"}
            </h2>
            <ul className={cn("grid gap-3", !any && "md:grid-cols-2")}>
              {SERVICES.map((service) => (
                <li key={service.slug}>
                  <ServiceCard service={service} compact={any} />
                </li>
              ))}
            </ul>
            <p className="text-xs leading-5 text-muted-foreground">We quote before any work starts, and you only pay for work you&apos;ve accepted.</p>
          </section>
        </div>
      </PageBody>
    </main>
  )
}

function RequestList({ title, requests }: { title: string; requests: MyServiceRequest[] }) {
  const id = title.toLowerCase().replace(/\s/g, "-")
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="text-sm font-semibold">
        {title}
      </h2>
      <ul className="divide-y overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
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
      className="flex gap-3 px-4 py-3.5 outline-none transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
    >
      <span aria-hidden="true" className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <ServiceIcon name={findService(request.slug)?.icon ?? "IconShieldCheck"} className="size-5" />
      </span>
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="flex items-baseline gap-2">
          <span className="min-w-0 flex-1 truncate text-sm font-semibold">{serviceName(request.slug)}</span>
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

export function ServicesHomeSkeleton() {
  return (
    <main className="w-full min-w-0" aria-busy="true">
      <PageHeader title={TITLE} description={LEAD} />
      <PageBody>
        <span role="status" className="sr-only">
          Loading your services…
        </span>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="flex flex-col gap-3">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-24 rounded-xl" />
          </div>
          <div className="flex flex-col gap-3">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-24 rounded-xl" />
          </div>
        </div>
      </PageBody>
    </main>
  )
}
