"use client"

import { useCallback, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { IconArrowRight, IconCheck, IconReceipt } from "@tabler/icons-react"
import { toast } from "sonner"

import { UserAvatar } from "@/components/account/user-avatar"
import { PageTrail } from "@/components/navigation/page-trail"
import { RequestAnswers } from "@/components/service-space/answers"
import { ServiceChat } from "@/components/service-space/chat"
import type { ComposerHandle } from "@/components/service-space/composer"
import { FileCard } from "@/components/service-space/files"
import { dateOf, whenOf } from "@/components/service-space/format"
import { Panel } from "@/components/service-space/panel"
import { QuoteInDetails } from "@/components/service-space/quote-card"
import { SpaceLayout, useSpaceTab, useWide } from "@/components/service-space/space-layout"
import { ServiceStages } from "@/components/service-space/stages"
import { ServiceStatusBadge } from "@/components/service-space/status-badge"
import { useServiceThread, type SpaceTransport } from "@/components/service-space/use-service-thread"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { adminLogHrefForTarget } from "@/lib/admin/log-links"
import { inboxHref, isLate, waited } from "@/lib/services/admin-inbox"
import type { RequestContext } from "@/lib/services/admin"
import {
  createTeamUpload,
  deleteServiceMessage,
  editServiceMessage,
  markNoReplyNeeded,
  markTeamRead,
  nudgeCustomer,
  sendTeamMessage,
} from "@/lib/services/admin-actions"
import { serviceName } from "@/lib/services/catalogue"
import { formatSaPhone } from "@/lib/services/request"
import { isFinished } from "@/lib/services/status"
import type { ServiceThread } from "@/lib/services/thread"
import { cn } from "@/lib/utils"
import { QuickReplies } from "./quick-replies"
import { RequestNote } from "./request-note"
import { RequestStatus } from "./request-status"
import { SendQuote } from "./send-quote"
import { requestsChanged, useWaitingRequests } from "./updates"

const teamTransport = (requestId: string): SpaceTransport => ({
  side: "team",
  requestId,
  threadUrl: `/admin/requests/${requestId}/thread`,
  fileHref: (fileId, use) => `/admin/requests/${requestId}/files/${fileId}${use === "save" ? "" : `?as=${use}`}`,
  send: async (message) => {
    const result = await sendTeamMessage({ requestId, ...message })
    if (result.ok) requestsChanged()
    return result
  },
  upload: (file) => createTeamUpload({ requestId, ...file }),
  markRead: () => markTeamRead({ requestId }),
  nudge: () => nudgeCustomer({ requestId }),
  editMessage: (message) => editServiceMessage({ requestId, ...message }),
  deleteMessage: (message) => deleteServiceMessage({ requestId, ...message }),
})

const tenderHref = (ocid: string) => `/admin/tenders/${encodeURIComponent(ocid)}`

/** One request as the team sees it: the same conversation, with what's needed to run it. */
export function RequestSpace({ requestId, initial, context }: { requestId: string; initial: ServiceThread; context: RequestContext }) {
  const transport = useMemo(() => teamTransport(requestId), [requestId])
  const composer = useRef<ComposerHandle>(null)
  const wide = useWide()
  const [tab, setTab] = useSpaceTab()
  const state = useServiceThread(transport, initial, wide || tab === "chat")
  const waitingElsewhere = useWaitingRequests()
  const thread = state.thread ?? initial
  const { refresh } = state
  const { request, quotes, messages } = thread

  // Decided here, or by a status that means nothing is owed until the customer writes again.
  const [handledFor, setHandledFor] = useState(context.needsReply ? null : initial.request.lastCustomerAt)
  const answered = request.lastTeamAt !== null && request.lastTeamAt > request.lastCustomerAt
  const needsReply = !answered && handledFor !== request.lastCustomerAt
  const handled = useCallback(() => {
    setHandledFor(request.lastCustomerAt)
    requestsChanged()
  }, [request.lastCustomerAt])

  const name = serviceName(request.slug)
  const person = { name: request.contactName || context.displayName || context.email || "Customer", avatarUrl: context.avatarUrl }
  const openQuote = quotes.find((quote) => quote.status === "sent")
  const shownQuote = openQuote ?? quotes.findLast((quote) => quote.status === "accepted") ?? quotes.at(-1)
  const files = messages.flatMap((message) => message.files).reverse()

  const quoteButton = (
    <SendQuote
      requestId={requestId}
      customer={person.name}
      last={shownQuote}
      replaces={Boolean(openQuote)}
      onSent={() => {
        requestsChanged()
        setTab("chat")
        return refresh()
      }}
    >
      <Button type="button" variant="outline" size="sm">
        <IconReceipt data-icon="inline-start" />
        {quotes.length ? "New quote" : "Send quote"}
      </Button>
    </SendQuote>
  )

  return (
    <SpaceLayout
      tab={tab}
      onTabChange={setTab}
      trail={<PageTrail items={[{ name: "Requests", path: "/admin/requests" }, { name: person.name, path: `/admin/requests/${requestId}` }]} />}
      title={person.name}
      badge={
        <>
          <RequestStatus
            requestId={requestId}
            status={request.status}
            customer={person.name}
            onChanged={(status) => {
              if (isFinished(status) || status === "waiting_on_customer") handled()
              return refresh()
            }}
          />
          <ReplyState needsReply={needsReply} since={request.lastCustomerAt} />
        </>
      }
      actions={
        !needsReply && waitingElsewhere > 0 ? (
          <Button asChild variant="outline" size="sm" className="keyboard:hidden max-sm:hidden">
            <Link href={inboxHref({ view: "reply" })}>
              Next in line
              <span className="text-muted-foreground tabular-nums">{waitingElsewhere}</span>
              <IconArrowRight data-icon="inline-end" />
            </Link>
          </Button>
        ) : null
      }
      chat={
        <ServiceChat
          state={state}
          thread={thread}
          transport={transport}
          other={person}
          tenderHref={tenderHref}
          composerRef={composer}
          tools={
            <div className="flex flex-wrap items-center gap-1.5 pb-2 keyboard:hidden">
              {quoteButton}
              <QuickReplies slug={request.slug} onPick={(text) => composer.current?.insert(text)} />
              {needsReply ? <NoReplyNeeded requestId={requestId} onDone={handled} /> : null}
            </div>
          }
        />
      }
      details={
        <>
          <Panel title={name}>
            <ServiceStages status={request.status} quoteAccepted={quotes.some((quote) => quote.status === "accepted")} className="-mx-1" />
            <RequestAnswers request={request} tenderHref={tenderHref} />
            <p className="text-xs text-muted-foreground">Asked on {dateOf(request.createdAt)}</p>
          </Panel>
          <Panel title="Customer">
            <Customer context={context} person={person} />
          </Panel>
          {shownQuote ? (
            <div className="flex flex-col gap-2">
              <QuoteInDetails quote={shownQuote} side="team" inChat={messages.some((message) => message.quoteId === shownQuote.id)} />
              {quotes.length > 1 ? <p className="px-1 text-xs text-muted-foreground">{quotes.length} quotes sent. Earlier ones are in the messages.</p> : null}
            </div>
          ) : null}
          <RequestNote requestId={requestId} note={context.adminNote} />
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
          {context.others.length ? (
            <Panel title="Their other requests">
              <ul className="flex flex-col gap-2 text-sm">
                {context.others.map((other) => (
                  <li key={other.id} className="flex items-center justify-between gap-2">
                    <Link href={`/admin/requests/${other.id}`} className="min-w-0 truncate underline-offset-4 hover:underline">
                      {serviceName(other.slug)} <span className="text-muted-foreground">· {whenOf(other.createdAt)}</span>
                    </Link>
                    <ServiceStatusBadge status={other.status} side="team" />
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}
          <Button asChild variant="ghost" size="sm" className="self-start text-muted-foreground">
            <Link href={adminLogHrefForTarget("service_request", requestId)}>What changed on this request</Link>
          </Button>
        </>
      }
    />
  )
}

function ReplyState({ needsReply, since }: { needsReply: boolean; since: string }) {
  if (!needsReply) return null
  const wait = waited(since)
  return (
    <span className={cn("text-xs font-medium whitespace-nowrap", isLate(since) ? "text-destructive" : "text-muted-foreground")} suppressHydrationWarning>
      {wait === "just now" ? "Wrote just now" : `Waiting ${wait}`}
    </span>
  )
}

function NoReplyNeeded({ requestId, onDone }: { requestId: string; onDone: () => void }) {
  const [saving, setSaving] = useState(false)
  async function save() {
    setSaving(true)
    const result = await markNoReplyNeeded({ requestId }).catch(() => ({ ok: false as const, message: "That could not be saved. Please try again." }))
    setSaving(false)
    if (result.ok) onDone()
    else toast.error(result.message)
  }
  return (
    <Button type="button" variant="ghost" size="sm" disabled={saving} onClick={() => void save()} className="px-1.5 text-muted-foreground">
      {saving ? <Spinner data-icon="inline-start" /> : <IconCheck data-icon="inline-start" />}
      No reply needed
    </Button>
  )
}

function Customer({ context, person }: { context: RequestContext; person: { name: string; avatarUrl: string | null } }) {
  return (
    <>
      <div className="flex items-center gap-3">
        <UserAvatar name={person.name} src={person.avatarUrl} className="size-9" fallbackClassName="text-xs" />
        <div className="min-w-0 text-sm">
          <p className="truncate font-medium">{person.name}</p>
          {context.email ? <p className="truncate text-xs text-muted-foreground select-text">{context.email}</p> : null}
        </div>
      </div>
      <dl className="flex flex-col gap-2 text-sm [&_dd]:min-w-0 [&_dd]:truncate [&_dt]:text-muted-foreground [&>div]:flex [&>div]:justify-between [&>div]:gap-4">
        {context.phone ? (
          <div>
            <dt>Phone</dt>
            <dd className="tabular-nums">{formatSaPhone(context.phone)}</dd>
          </div>
        ) : null}
        {context.workspace ? (
          <div>
            <dt>Workspace</dt>
            <dd>
              <Link href={`/admin/workspaces/${context.workspace.id}`} className="underline-offset-4 hover:underline">
                {context.workspace.name ?? "Unnamed workspace"}
              </Link>
            </dd>
          </div>
        ) : null}
        {context.joinedAt ? (
          <div>
            <dt>Joined</dt>
            <dd>{dateOf(context.joinedAt)}</dd>
          </div>
        ) : null}
      </dl>
      <Button asChild variant="outline" size="sm" className="self-start">
        <Link href={`/admin/people/${context.userId}`}>Open account</Link>
      </Button>
    </>
  )
}
