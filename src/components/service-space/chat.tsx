"use client"

import { memo, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react"
import { IconAlertCircle, IconArrowDown, IconCircleCheck, IconRefresh, IconX } from "@tabler/icons-react"

import { UserAvatar } from "@/components/account/user-avatar"
import { BrandMark } from "@/components/brand-logo"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Bubble, BubbleContent } from "@/components/ui/bubble"
import { Button } from "@/components/ui/button"
import { Marker, MarkerContent, MarkerIcon } from "@/components/ui/marker"
import { Message, MessageAvatar, MessageContent, MessageFooter, MessageHeader } from "@/components/ui/message"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
  useMessageScroller,
} from "@/components/ui/message-scroller"
import { Spinner } from "@/components/ui/spinner"
import { serviceName } from "@/lib/services/catalogue"
import { statusEvent, type ServiceSide } from "@/lib/services/status"
import { otherSide, threadRows, type ServiceMessage, type ServiceQuote, type ServiceThread } from "@/lib/services/thread"
import { cn } from "@/lib/utils"
import { RequestAnswers } from "./answers"
import { Composer, type ComposerHandle } from "./composer"
import { FileCard, type FileHref } from "./files"
import { dayOf, timeOf } from "./format"
import { MessageText } from "./message-text"
import { QuoteCard, quoteElementId, type AnswerQuote } from "./quote-card"
import type { Outgoing, ServiceThreadState, SpaceTransport } from "./use-service-thread"

export type ChatPerson = { name: string; avatarUrl: string | null }

type Props = {
  state: ServiceThreadState
  thread: ServiceThread
  transport: SpaceTransport
  /** Who is on the other side of this screen. */
  other: ChatPerson
  onAnswerQuote?: AnswerQuote
  tenderHref?: (ocid: string) => string
  /** Extra controls above the message box, such as the team's "Send a quote". */
  tools?: ReactNode
  /** The message box, for controls that put text in it. */
  composerRef?: RefObject<ComposerHandle | null>
  className?: string
}

/** The conversation and the box to write in, the same for the customer and the team. */
export function ServiceChat(props: Props) {
  return (
    <MessageScrollerProvider autoScroll defaultScrollPosition="end">
      <Conversation {...props} />
    </MessageScrollerProvider>
  )
}

const asMessage = (item: Outgoing, side: ServiceSide, after: string): ServiceMessage => ({
  id: item.clientId,
  clientId: item.clientId,
  // This device's clock can be behind the server's; it still comes last.
  at: item.at > after ? item.at : after,
  sender: side,
  kind: "text",
  body: item.body,
  quoteId: null,
  status: null,
  files: item.files.map((file) => ({ id: "", name: file.name, mime: file.mime, size: file.size })),
})

function Conversation({ state, thread, transport, other, onAnswerQuote, tenderHref, tools, composerRef, className }: Props) {
  const { side, requestId } = transport
  const { outbox } = state
  const { scrollToEnd } = useMessageScroller()
  const ownComposer = useRef<ComposerHandle>(null)
  const composer = composerRef ?? ownComposer
  const [dropping, setDropping] = useState(false)
  const viewport = useRef<HTMLDivElement>(null)
  const fromEnd = useRef<number | null>(null)
  const { request, messages, quotes } = thread

  const rows = useMemo(() => {
    const after = messages.at(-1)?.at ?? request.createdAt
    const last = Date.parse(after)
    return threadRows([...messages, ...outbox.map((item) => asMessage(item, side, new Date(last).toISOString()))])
  }, [messages, outbox, side, request.createdAt])
  const unsent = useMemo(() => new Map(outbox.map((item) => [item.clientId, item])), [outbox])

  // "Seen" goes under the team's newest message the customer has read.
  const seenId = useMemo(() => {
    if (side !== "team" || !request.customerReadAt) return null
    const read = Date.parse(request.customerReadAt)
    const mine = messages.filter((message) => message.sender === "team")
    const newest = mine.at(-1)
    return newest && Date.parse(newest.at) <= read ? newest.id : null
  }, [messages, request.customerReadAt, side])

  // Older messages go in above: stay on the ones being read, however far that is from the end.
  function showEarlier() {
    void state.loadEarlier(() => {
      const view = viewport.current
      fromEnd.current = view ? view.scrollHeight - view.scrollTop : null
    })
  }
  useLayoutEffect(() => {
    const view = viewport.current
    const keep = fromEnd.current
    fromEnd.current = null
    if (keep === null || !view) return
    // Rows settle to their real height over the next few frames.
    let frames = 6
    let frame = 0
    const stay = () => {
      view.scrollTop = view.scrollHeight - keep
      if (frames-- > 0) frame = requestAnimationFrame(stay)
    }
    stay()
    return () => cancelAnimationFrame(frame)
  }, [messages])

  return (
    <section
      aria-label="Messages"
      className={cn("relative flex min-h-0 min-w-0 flex-1 flex-col", className)}
      onDragEnter={(event) => event.dataTransfer.types.includes("Files") && setDropping(true)}
      onDragOver={(event) => event.dataTransfer.types.includes("Files") && event.preventDefault()}
      onDragLeave={(event) => !event.currentTarget.contains(event.relatedTarget as Node | null) && setDropping(false)}
      onDrop={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return
        event.preventDefault()
        setDropping(false)
        composer.current?.addFiles(Array.from(event.dataTransfer.files))
      }}
    >
      <MessageScroller className="h-auto flex-1">
        <MessageScrollerViewport ref={viewport} aria-label="Conversation" className="[scrollbar-gutter:auto]">
          <MessageScrollerContent className="mx-auto w-full max-w-3xl gap-4 px-4 py-5 short:py-3">
            {thread.earlier ? (
              <MessageScrollerItem className="flex flex-col items-center gap-1">
                <Button type="button" variant="outline" size="sm" disabled={state.loadingEarlier} onClick={showEarlier}>
                  {state.loadingEarlier ? <Spinner data-icon="inline-start" /> : null}
                  Show earlier messages
                </Button>
                {state.earlierFailed ? (
                  <p role="alert" className="text-xs text-destructive">
                    Earlier messages could not be loaded. Try again.
                  </p>
                ) : null}
              </MessageScrollerItem>
            ) : (
              <MessageScrollerItem messageId="request" className="flex flex-col gap-4">
                <Marker variant="separator" className="text-xs">
                  <MarkerContent>{dayOf(request.createdAt)}</MarkerContent>
                </Marker>
                <RequestMessage thread={thread} side={side} other={other} tenderHref={tenderHref} />
              </MessageScrollerItem>
            )}
            {rows.map((row, index) => {
              // The request above already carries the first day.
              if (row.type === "day")
                return index === 0 && !thread.earlier && dayOf(row.at) === dayOf(request.createdAt) ? null : (
                  <MessageScrollerItem key={row.key}>
                    <Marker variant="separator" className="text-xs">
                      <MarkerContent>{dayOf(row.at)}</MarkerContent>
                    </Marker>
                  </MessageScrollerItem>
                )
              if (row.type === "event")
                return (
                  <MessageScrollerItem key={row.key} messageId={row.message.id}>
                    <Marker className="justify-center text-xs">
                      <MarkerIcon>
                        <IconCircleCheck />
                      </MarkerIcon>
                      <MarkerContent className="text-center">
                        {statusEvent(row.message.status ?? "", side)} · {timeOf(row.message.at)}
                      </MarkerContent>
                    </Marker>
                  </MessageScrollerItem>
                )
              return (
                <MessageScrollerItem key={row.key} messageId={row.key}>
                  <MessageRun
                    messages={row.messages}
                    mine={row.sender === side}
                    side={side}
                    other={other}
                    quotes={quotes}
                    fileHref={transport.fileHref}
                    onAnswerQuote={onAnswerQuote}
                    unsent={row.sender === side ? unsent : NONE}
                    seen={row.messages.at(-1)!.id === seenId}
                    onRetry={state.retry}
                    onDiscard={state.discard}
                  />
                </MessageScrollerItem>
              )
            })}
          </MessageScrollerContent>
        </MessageScrollerViewport>
        <MessageScrollerButton variant="outline" className="rounded-full shadow-sm" size="icon-sm">
          <IconArrowDown />
          <span className="sr-only">Go to the latest message</span>
        </MessageScrollerButton>
      </MessageScroller>

      <div className="mx-auto w-full max-w-3xl px-3 pt-1 pb-3 sm:px-4 short:pb-2">
        {state.error ? (
          <Alert variant="destructive" className="mb-2">
            <IconAlertCircle />
            <AlertDescription>{state.error.message}</AlertDescription>
          </Alert>
        ) : null}
        {request.chatOpen ? tools : null}
        {request.chatOpen ? (
          <Composer
            ref={composer}
            transport={{ requestId, upload: transport.upload }}
            autoFocus={side === "team"}
            placeholder={side === "customer" ? "Write a message" : `Reply to ${other.name}`}
            onSend={(body, files) => {
              state.send(body, files)
              // After the message is on the page.
              requestAnimationFrame(() => scrollToEnd({ behavior: "smooth" }))
            }}
          />
        ) : (
          <p className="rounded-xl bg-muted px-3 py-2.5 text-center text-sm text-muted-foreground">Messages aren&apos;t open for this request yet.</p>
        )}
      </div>

      {dropping && request.chatOpen ? (
        <div aria-hidden="true" className="pointer-events-none absolute inset-2 z-10 flex items-center justify-center rounded-xl border-2 border-dashed border-primary bg-card/90 text-sm font-medium text-primary">
          Drop files to attach them
        </div>
      ) : null}
    </section>
  )
}

const NONE = new Map<string, Outgoing>()

function Face({ side, person }: { side: ServiceSide; person: ChatPerson }) {
  return (
    <MessageAvatar className="bg-transparent">
      {side === "team" && !person.avatarUrl && person.name === "OpenBids" ? (
        <BrandMark className="size-8" />
      ) : (
        <UserAvatar name={person.name} src={person.avatarUrl} className="size-8" fallbackClassName="text-xs" />
      )}
    </MessageAvatar>
  )
}

/**
 * What was asked for opens the conversation, as the customer's first message.
 * Where the details sit beside it, they hold the answers and only the note is said here.
 */
const RequestMessage = memo(function RequestMessage({ thread, side, other, tenderHref }: { thread: ServiceThread; side: ServiceSide; other: ChatPerson; tenderHref?: (ocid: string) => string }) {
  const mine = side === "customer"
  const { request, messages } = thread
  const says = (className: string, children: ReactNode) => (
    <Message align={mine ? "end" : "start"} className={className}>
      {mine ? null : <Face side={otherSide(side)} person={other} />}
      <MessageContent className="gap-1.5">
        {mine ? null : <MessageHeader>{other.name}</MessageHeader>}
        {children}
        <MessageFooter className="font-normal">{timeOf(request.createdAt)}</MessageFooter>
      </MessageContent>
    </Message>
  )
  return (
    <>
      <Marker className="hidden justify-center text-xs lg:flex">
        <MarkerContent className="text-center">
          {mine ? "You sent this request" : `${other.name} asked for ${serviceName(request.slug)}`} · {timeOf(request.createdAt)}
        </MarkerContent>
      </Marker>
      {request.note
        ? says(
            "max-lg:hidden",
            <Bubble variant={mine ? "default" : "muted"} align={mine ? "end" : "start"} className="max-w-[80%]">
              <BubbleContent>
                <MessageText text={request.note} />
              </BubbleContent>
            </Bubble>
          )
        : null}
      {says(
        "lg:hidden",
        <Bubble variant={mine ? "tinted" : "muted"} align={mine ? "end" : "start"} className="max-w-[90%] sm:max-w-[80%]">
          <BubbleContent className="px-4 py-3">
            {mine ? null : <p className="mb-3 font-medium">{serviceName(request.slug)}</p>}
            <RequestAnswers request={request} tenderHref={tenderHref} />
          </BubbleContent>
        </Bubble>
      )}
      {mine && messages.length === 0 && request.chatOpen ? (
        <p className="mx-auto max-w-sm text-center text-sm leading-6 text-balance text-muted-foreground">We&apos;ll reply here within one working day. Add anything that could help in the meantime, such as documents.</p>
      ) : null}
    </>
  )
})

/** Messages sent one after the other by the same side, under one face and one time. */
const MessageRun = memo(function MessageRun({
  messages,
  mine,
  side,
  other,
  quotes,
  fileHref,
  onAnswerQuote,
  unsent,
  seen,
  onRetry,
  onDiscard,
}: {
  messages: ServiceMessage[]
  mine: boolean
  side: ServiceSide
  other: ChatPerson
  quotes: ServiceQuote[]
  fileHref: FileHref
  onAnswerQuote?: AnswerQuote
  unsent: Map<string, Outgoing>
  seen: boolean
  onRetry: (item: Outgoing) => void
  onDiscard: (item: Outgoing) => void
}) {
  const last = messages.at(-1)!
  const waiting = messages.map((message) => (message.clientId ? unsent.get(message.clientId) : undefined)).filter((item) => item !== undefined)
  const failed = waiting.filter((item) => item.failed)
  const align = mine ? "end" : "start"
  return (
    <Message align={align}>
      {mine ? null : <Face side={otherSide(side)} person={other} />}
      <MessageContent className="gap-1.5">
        {mine ? null : <MessageHeader>{other.name}</MessageHeader>}
        {messages.map((message) => {
          const quote = message.kind === "quote" ? quotes.find((item) => item.id === message.quoteId) : undefined
          if (quote)
            return (
              <div key={message.id} id={quoteElementId(quote.id)} className={cn("flex w-full p-px", mine && "justify-end")}>
                <QuoteCard quote={quote} side={side} onAnswer={onAnswerQuote} />
              </div>
            )
          return (
            <div key={message.clientId ?? message.id} data-slot="bubble-group" className={cn("flex w-full min-w-0 flex-col gap-1.5", mine ? "items-end" : "items-start")}>
              {message.body ? (
                <Bubble variant={mine ? "default" : "muted"} align={align} className="max-w-[85%] sm:max-w-[80%]">
                  <BubbleContent>
                    <MessageText text={message.body} />
                  </BubbleContent>
                </Bubble>
              ) : null}
              {message.files.map((file, index) => (
                <FileCard key={file.id || index} file={file} href={fileHref} />
              ))}
            </div>
          )
        })}
        {failed.length ? (
          <MessageFooter role="alert" className="flex-wrap gap-x-2 gap-y-1 font-normal text-destructive">
            <span>{failed[0].failed}</span>
            <span className="flex gap-1">
              <Button type="button" variant="outline" size="xs" onClick={() => failed.forEach(onRetry)}>
                <IconRefresh data-icon="inline-start" />
                Try again
              </Button>
              <Button type="button" variant="ghost" size="xs" onClick={() => failed.forEach(onDiscard)}>
                <IconX data-icon="inline-start" />
                Delete
              </Button>
            </span>
          </MessageFooter>
        ) : (
          <MessageFooter className="font-normal">{waiting.length ? "Sending…" : `${timeOf(last.at)}${seen ? " · Seen" : ""}`}</MessageFooter>
        )}
      </MessageContent>
    </Message>
  )
})
