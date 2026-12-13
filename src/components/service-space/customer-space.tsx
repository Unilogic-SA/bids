"use client"

import { useEffect, useMemo } from "react"
import Link from "next/link"

import { useAccount } from "@/components/account/account-provider"
import { UserAvatar } from "@/components/account/user-avatar"
import { BrandMark } from "@/components/brand-logo"
import { PageTrail } from "@/components/navigation/page-trail"
import { PAGE_CONTAINER } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { authPageHref } from "@/lib/auth/redirects"
import { MY_SERVICES_PATH, serviceName, serviceSpacePath } from "@/lib/services/catalogue"
import { statusNext } from "@/lib/services/status"
import type { ServiceThread } from "@/lib/services/thread"
import { cn } from "@/lib/utils"
import { RequestAnswers } from "./answers"
import { ServiceChat } from "./chat"
import { FileCard } from "./files"
import { dateOf } from "./format"
import { Panel } from "./panel"
import { QuoteInDetails, type AnswerQuote } from "./quote-card"
import { SpaceLayout, SpaceSkeleton, useSpaceTab, useWide } from "./space-layout"
import { ServiceStages } from "./stages"
import { ServiceStatusBadge } from "./status-badge"
import { useServiceThread, type SendResult, type SpaceTransport, type UploadTicket } from "./use-service-thread"

/** Conversations opened since the page loaded, per person, so going back to one shows it at once. */
const opened = new Map<string, ServiceThread>()

async function post<T>(requestId: string, body: object): Promise<{ status: number; body: T | null }> {
  const response = await fetch(`/api/workspace/services/${requestId}`, {
    method: "POST",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  })
  return { status: response.status, body: (await response.json().catch(() => null)) as T | null }
}

const customerTransport = (requestId: string): SpaceTransport => ({
  side: "customer",
  requestId,
  threadUrl: `/api/workspace/services/${requestId}`,
  fileHref: (fileId, use) => `/api/workspace/services/${requestId}/files/${fileId}${use === "save" ? "" : `?as=${use}`}`,
  send: async (message) => {
    const { status, body } = await post<{ message: unknown }>(requestId, { type: "message", ...message })
    if (status === 200 && body) return { ok: true, message: body.message } as SendResult
    return { ok: false, message: typeof body?.message === "string" ? body.message : "Your message could not be sent. Please try again." }
  },
  upload: async (file) => {
    const { body } = await post<UploadTicket>(requestId, { type: "upload", ...file })
    return body && (body.ok || typeof body.message === "string") ? body : { ok: false, message: "The file could not be uploaded. Please try again." }
  },
  markRead: () => post(requestId, { type: "read" }),
  nudge: () => post(requestId, { type: "nudge" }),
})

/** The customer's own space for one request: where it stands, the conversation, quotes and files. */
export function CustomerSpace({ requestId }: { requestId: string }) {
  const { account } = useAccount()
  const userId = account.status === "signed-in" ? account.user.id : null
  if (account.status === "signed-out") return <SpaceMessage kind="signed-out" requestId={requestId} />
  return <Space key={requestId} requestId={requestId} userId={userId} />
}

function Space({ requestId, userId }: { requestId: string; userId: string | null }) {
  const transport = useMemo(() => customerTransport(requestId), [requestId])
  const wide = useWide()
  const [tab, setTab] = useSpaceTab()
  const cacheKey = userId ? `${userId}:${requestId}` : null
  const state = useServiceThread(transport, cacheKey ? (opened.get(cacheKey) ?? null) : null, wide || tab === "chat")
  const { thread, error, refresh } = state

  useEffect(() => {
    if (cacheKey && thread) opened.set(cacheKey, thread)
  }, [cacheKey, thread])

  const answerQuote = useMemo<AnswerQuote>(
    () => async (quoteId, accept) => {
      const failed = "Your answer could not be saved. Please try again."
      const { status, body } = await post<{ message?: string }>(requestId, { type: "answer", quoteId, accept }).catch(() => ({ status: 0, body: null }))
      if (status === 200 || status === 409) await refresh()
      return status === 200 ? null : (body?.message ?? failed)
    },
    [requestId, refresh]
  )

  if (!thread) {
    if (!error) return <SpaceSkeleton />
    return <SpaceMessage kind={error.signedOut ? "signed-out" : error.missing ? "missing" : "failed"} message={error.message} requestId={requestId} onRetry={() => void refresh()} />
  }

  const { request, quotes, messages } = thread
  const name = serviceName(request.slug)
  const person = { name: request.person?.name || "OpenBids", avatarUrl: request.person?.avatarUrl ?? null }
  const quote = quotes.find((item) => item.status === "sent") ?? quotes.findLast((item) => item.status === "accepted")
  const files = messages.flatMap((message) => message.files).reverse()

  return (
    <SpaceLayout
      tab={tab}
      onTabChange={setTab}
      trail={<PageTrail items={[{ name: "Services", path: MY_SERVICES_PATH }, { name, path: serviceSpacePath(requestId) }]} />}
      title={name}
      badge={<ServiceStatusBadge status={request.status} side="customer" />}
      chat={<ServiceChat state={state} thread={thread} transport={transport} other={person} onAnswerQuote={answerQuote} />}
      details={
        <>
          <Panel title="Progress">
            <ServiceStages status={request.status} quoteAccepted={quotes.some((item) => item.status === "accepted")} className="-mx-1" />
            <p className="text-sm leading-6 text-muted-foreground">{statusNext(request.status)}</p>
          </Panel>
          {quote ? <QuoteInDetails quote={quote} side="customer" onAnswer={answerQuote} inChat={messages.some((message) => message.quoteId === quote.id)} /> : null}
          <Panel title="Your request">
            <RequestAnswers request={request} />
            <p className="text-xs text-muted-foreground">Sent {dateOf(request.createdAt)}</p>
          </Panel>
          <Panel title="Looking after this">
            <div className="flex items-center gap-3">
              {person.avatarUrl || request.person?.name ? (
                <UserAvatar name={person.name} src={person.avatarUrl} className="size-9" fallbackClassName="text-xs" />
              ) : (
                <BrandMark className="size-8" />
              )}
              <div className="min-w-0 text-sm">
                <p className="truncate font-medium">{person.name}</p>
                <p className="text-xs text-muted-foreground">{request.person?.name ? "Your contact at OpenBids" : "The OpenBids team"}</p>
              </div>
            </div>
          </Panel>
          {files.length ? (
            <Panel title="Files">
              <ul className="flex flex-col gap-2">
                {files.map((file) => (
                  <li key={file.id}>
                    <FileCard file={file} href={transport.fileHref} picture={false} className="w-full" />
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}
        </>
      }
    />
  )
}

function SpaceMessage({ kind, message, requestId, onRetry }: { kind: "signed-out" | "missing" | "failed"; message?: string; requestId: string; onRetry?: () => void }) {
  const words = {
    "signed-out": { title: "Sign in to open your request", text: "Your messages, quotes and files are kept in your account." },
    missing: { title: "This request isn't on your account", text: "It may have been made with a different email. Check which account you're signed in to." },
    failed: { title: "Your request didn't load", text: message ?? "Please try again." },
  }[kind]
  return (
    <main className={cn(PAGE_CONTAINER, "py-8")}>
      <Empty className="items-start justify-start gap-4 px-0 text-left">
        <EmptyHeader className="max-w-xl items-start gap-2">
          <EmptyTitle className="text-xl font-semibold md:text-2xl">{words.title}</EmptyTitle>
          <EmptyDescription className="text-sm leading-6">{words.text}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent className="flex-row flex-wrap items-start">
          {kind === "signed-out" ? (
            <Button asChild>
              <Link href={authPageHref("/sign-in", serviceSpacePath(requestId))}>Sign in</Link>
            </Button>
          ) : kind === "failed" ? (
            <Button type="button" onClick={onRetry}>
              Try again
            </Button>
          ) : (
            <Button asChild>
              <Link href={MY_SERVICES_PATH}>Go to your services</Link>
            </Button>
          )}
        </EmptyContent>
      </Empty>
    </main>
  )
}
