"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import {
  IconAlertTriangle,
  IconArrowRight,
  IconBan,
  IconBell,
  IconBellOff,
  IconCalendar,
  IconCalendarRepeat,
  IconChecks,
  IconChevronLeft,
  IconChevronRight,
  IconClock,
  IconListCheck,
  IconMessage,
  IconSettings,
  IconUserPlus,
  IconX,
} from "@tabler/icons-react"
import { useAccount } from "@/components/account/account-provider"
import { useOpenSettings } from "@/components/app-shell/settings-context"
import { useWorkspace } from "@/components/workspace/workspace-provider"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useIsMobile } from "@/hooks/use-mobile"
import { cn } from "@/lib/utils"
import {
  ACTIVITY_CHANGED_EVENT,
  activityBidHref,
  activityHref,
  activityMessage,
  ago,
  type ActivityAction,
  type ActivityItem,
  type ActivityPage,
  type ActivityReason,
  type ActivityTone,
} from "@/lib/activity/types"
import { workspaceDate } from "@/lib/workspace/presentation"
import type { WorkspacePage } from "@/lib/workspace/types"
import { fetchAgain } from "@/lib/read-again"
import { MY_SERVICES_PATH } from "@/lib/services/catalogue"
import { setServiceUpdates, useServiceUpdates } from "@/components/service-space/updates"

/** The bell only asks for a number; the list loads when it is opened. */
const COUNT_INTERVAL = 5 * 60_000
const OPEN_INTERVAL = 60_000
const FOCUS_THROTTLE = 30_000
const PAGE_SIZE = 20

type Props = { open: boolean; onOpenChange: (open: boolean) => void }
/** An active bid whose closing time has gone by without a recorded submission. */
type Lapsed = { id: string; title: string; reference: string | null; closingAt: string }
const LAPSED_PAGE_LIMIT = 10

/**
 * Active bids come back soonest-closing first, so lapsed ones lead the list.
 * The activity feed only covers upcoming deadlines; this fills the gap
 * without a new query.
 */
function lapsedBids(page: WorkspacePage, now = Date.now()): Lapsed[] {
  return page.items
    .filter((bid) => !bid.archived_at && !bid.outcome && bid.stage !== "submitted" && bid.tender.closing_at && Date.parse(bid.tender.closing_at) < now)
    .map((bid) => ({
      id: bid.id,
      title: bid.tender.title || bid.tender_snapshot.title || "Untitled notice",
      reference: bid.tender.tender_no || bid.tender_snapshot.tender_no || null,
      closingAt: bid.tender.closing_at as string,
    }))
}
export function ActivityMenu(props: Props) {
  const { account } = useAccount()
  if (account.status !== "signed-in")
    return (
      <Button variant="ghost" size="icon" disabled aria-label="Notifications unavailable">
        <IconBell />
      </Button>
    )
  return (
    <ActivityInbox
      key={account.user.id + ":" + account.workspace.id}
      {...props}
      companyId={account.workspace.id}
      workspaceName={account.workspace.name || "Your workspace"}
    />
  )
}

function ActivityInbox({ open, onOpenChange, companyId, workspaceName }: Props & { companyId: string; workspaceName: string }) {
  const mobile = useIsMobile()
  const router = useRouter()
  const workspace = useWorkspace()
  const openSettings = useOpenSettings()
  const { refreshAccount } = useAccount()
  const [page, setPage] = useState(1)
  const [count, setCount] = useState(0)
  const [result, setResult] = useState<{ page: number; data: ActivityPage } | null>(null)
  const [failure, setFailure] = useState<{ page: number; message: string } | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [lapsed, setLapsed] = useState<Lapsed[]>([])
  const alive = useRef(true)
  const locked = useRef(false)
  const sequence = useRef(0)
  const lastCount = useRef(0)
  const readRequest = useRef<AbortController | null>(null)
  const writes = useRef(new Set<AbortController>())
  const trigger = useRef<HTMLButtonElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const data = result?.page === page ? result.data : null
  const error = failure?.page === page ? failure.message : null

  const request = useCallback(
    async (query: string, signal: AbortSignal) => {
      const response = await fetchAgain(`/api/activity?company=${companyId}&${query}`, { cache: "no-store", credentials: "same-origin", signal })
      if (response.status === 403) refreshAccount()
      if (!response.ok) throw new Error("Notifications are temporarily unavailable. Please retry.")
      return response.json()
    },
    [companyId, refreshAccount]
  )

  const loadCount = useCallback(
    async (force = false) => {
      if (document.visibilityState !== "visible") return
      if (!force && Date.now() - lastCount.current < FOCUS_THROTTLE) return
      lastCount.current = Date.now()
      try {
        const value = (await request("view=count", new AbortController().signal)) as { unread: number; services?: number }
        if (!alive.current) return
        setCount(value.unread)
        setServiceUpdates(value.services ?? 0)
      } catch {
        // The bell keeps its last number; the list shows errors when opened.
      }
    },
    [request]
  )

  const loadLapsed = useCallback(
    async (signal: AbortSignal) => {
      try {
        // Soonest-closing first, so keep reading pages only while the last row
        // has also passed its closing date. Capped so a large workspace stays quick.
        const found: Lapsed[] = []
        for (let next = 1, read = 0; next <= LAPSED_PAGE_LIMIT; next++) {
          const response = await fetch(`/api/workspace?company=${companyId}&state=active&page=${next}`, { cache: "no-store", credentials: "same-origin", signal })
          if (!response.ok) break
          const value = (await response.json()) as WorkspacePage
          found.push(...lapsedBids(value))
          read += value.items.length
          const last = value.items.at(-1)?.tender.closing_at
          if (!value.items.length || read >= value.total || !last || Date.parse(last) >= Date.now()) break
        }
        if (alive.current && !signal.aborted) setLapsed(found)
      } catch {
        // Lapsed bids are a nudge; the activity list still loads without them.
      }
    },
    [companyId]
  )

  const loadList = useCallback(async () => {
    if (document.visibilityState !== "visible") return
    readRequest.current?.abort()
    const controller = new AbortController()
    readRequest.current = controller
    const id = ++sequence.current
    if (page === 1) void loadLapsed(controller.signal)
    try {
      const value = (await request(`view=inbox&page=${page}`, controller.signal)) as ActivityPage
      if (!alive.current || id !== sequence.current) return
      setResult({ page, data: value })
      setCount(value.unread)
      lastCount.current = Date.now()
      setFailure(null)
    } catch (cause) {
      if (controller.signal.aborted || !alive.current || id !== sequence.current) return
      setFailure({
        page,
        message: !navigator.onLine
          ? "You’re offline. Reconnect to refresh notifications."
          : cause instanceof Error
            ? cause.message
            : "Notifications could not be loaded.",
      })
    }
  }, [page, request, loadLapsed])

  useEffect(() => {
    alive.current = true
    const controllers = writes.current
    return () => {
      alive.current = false
      readRequest.current?.abort()
      for (const controller of controllers) controller.abort()
    }
  }, [])

  // Closed: a cheap count on a slow cadence, and when the tab comes back.
  useEffect(() => {
    if (open) return
    const initial = window.setTimeout(() => void loadCount(true), 0)
    const poll = window.setInterval(() => void loadCount(true), COUNT_INTERVAL)
    const refresh = () => void loadCount()
    const changed = () => void loadCount(true)
    window.addEventListener("focus", refresh)
    window.addEventListener("online", changed)
    window.addEventListener(ACTIVITY_CHANGED_EVENT, changed)
    document.addEventListener("visibilitychange", refresh)
    return () => {
      window.clearTimeout(initial)
      window.clearInterval(poll)
      window.removeEventListener("focus", refresh)
      window.removeEventListener("online", changed)
      window.removeEventListener(ACTIVITY_CHANGED_EVENT, changed)
      document.removeEventListener("visibilitychange", refresh)
    }
  }, [open, loadCount])

  // Open: the list itself, kept fresh while it is on screen.
  useEffect(() => {
    if (!open) return
    const refresh = () => void loadList()
    const initial = window.setTimeout(refresh, 0)
    const poll = window.setInterval(refresh, OPEN_INTERVAL)
    window.addEventListener(ACTIVITY_CHANGED_EVENT, refresh)
    return () => {
      window.clearTimeout(initial)
      window.clearInterval(poll)
      window.removeEventListener(ACTIVITY_CHANGED_EVENT, refresh)
      readRequest.current?.abort()
    }
  }, [open, loadList])

  async function mutate(body: object, label: string) {
    if (locked.current) return false
    locked.current = true
    setBusy(label)
    const controller = new AbortController()
    writes.current.add(controller)
    try {
      const response = await fetch("/api/activity", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, companyId }),
        signal: controller.signal,
      })
      if (response.status === 403) refreshAccount()
      if (!response.ok) throw new Error()
      if (!alive.current) return false
      await loadList()
      return true
    } catch {
      if (alive.current && !controller.signal.aborted) setFailure({ page, message: "Notifications could not be updated. Please retry." })
      return false
    } finally {
      writes.current.delete(controller)
      locked.current = false
      if (alive.current) setBusy(null)
    }
  }
  function update(item: ActivityItem, action: ActivityAction) {
    return mutate({ type: "item", bidId: item.bidId, keys: item.reasons.map((reason) => reason.key), action }, item.bidId)
  }
  async function openBid(href: string) {
    const current = workspace.accountGuard()
    try {
      if (!(await workspace.prepareToLeave())) {
        setFailure({ page, message: "Your to-dos could not be saved. Retry saving them before opening another bid." })
        return
      }
      if (!alive.current || !current()) return
      onOpenChange(false)
      router.push(href)
    } catch {
      if (alive.current) setFailure({ page, message: "This bid could not be opened. Please retry." })
    } finally {
      workspace.releaseSwitch()
    }
  }
  async function review(item: ActivityItem) {
    const current = workspace.accountGuard()
    try {
      if (!(await workspace.prepareToLeave())) {
        setFailure({ page, message: "Your to-dos could not be saved. Retry saving them before opening another bid." })
        return
      }
      if (item.unread) await update(item, "read")
      if (!alive.current || !current()) return
      onOpenChange(false)
      router.push(activityHref(item))
    } catch {
      if (alive.current) setFailure({ page, message: "This bid could not be opened. Please retry." })
    } finally {
      workspace.releaseSwitch()
    }
  }
  function settings() {
    onOpenChange(false)
    openSettings("notifications", trigger.current)
  }

  const listed = new Set(data?.items.map((item) => item.bidId))
  const passed = lapsed.filter((bid) => !listed.has(bid.id))
  const off = data && !data.preferences.changes && !data.preferences.cancellations && !data.preferences.reminders && !data.preferences.briefings
  const services = useServiceUpdates()
  const total = count + services
  const badge = total > 9 ? "9+" : String(total)
  const button = (
    <Button
      ref={trigger}
      aria-label={total ? `Notifications, ${total} unread` : "Notifications"}
      variant="ghost"
      size="icon"
      className="relative rounded-full data-[state=open]:bg-muted"
    >
      <IconBell aria-hidden="true" />
      {total > 0 ? (
        <span
          aria-hidden="true"
          className="absolute top-1.5 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] leading-none font-semibold text-primary-foreground tabular-nums ring-2 ring-sidebar md:-top-0.5 md:-right-1"
        >
          {badge}
        </span>
      ) : null}
    </Button>
  )

  const header = (
    <div className="flex items-start justify-between gap-3 border-b px-4 pt-3.5 pb-3">
      {mobile ? (
        <div className="grid min-w-0">
          <DrawerTitle ref={title} tabIndex={-1} className="text-base outline-none">
            Notifications
          </DrawerTitle>
          <DrawerDescription className="truncate text-xs">{workspaceName}</DrawerDescription>
        </div>
      ) : (
        <div className="grid min-w-0">
          <h2 className="font-heading text-sm font-semibold">Notifications</h2>
          <p className="truncate text-xs text-muted-foreground">{workspaceName}</p>
        </div>
      )}
      {data && data.unread > 0 ? (
        <Button
          size="sm"
          variant="ghost"
          className="-mr-2 shrink-0 text-primary hover:text-primary dark:text-chart-1 dark:hover:text-chart-1"
          disabled={Boolean(busy)}
          onClick={() => void mutate({ type: "all", seenAt: data.asOf }, "all")}
        >
          {busy === "all" ? <Spinner data-icon="inline-start" /> : <IconChecks data-icon="inline-start" />}
          Mark all as read
        </Button>
      ) : null}
    </div>
  )

  const body = (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" aria-busy={Boolean(busy) || (!data && !error)}>
      {error ? (
        <div role="alert" className="flex items-center justify-between gap-3 border-b bg-destructive/5 px-4 py-2.5 text-xs text-destructive">
          <p>{error}</p>
          <Button size="sm" className="shrink-0" onClick={() => void loadList()}>
            Retry
          </Button>
        </div>
      ) : null}
      {!data && !error ? (
        <div role="status" aria-label="Loading notifications" className="divide-y">
          {[1, 2, 3].map((value) => (
            <div key={value} className="flex gap-3 px-4 py-3.5">
              <Skeleton className="size-8 shrink-0 rounded-md" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3.5 w-2/3" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-1/3" />
              </div>
            </div>
          ))}
        </div>
      ) : null}
      {services > 0 && page === 1 && (data || error) ? (
        <Button
          type="button"
          variant="ghost"
          disabled={Boolean(busy) || workspace.switching}
          onClick={() => void openBid(MY_SERVICES_PATH)}
          className="h-auto w-full items-start justify-start gap-3 rounded-none border-b px-4 py-3.5 text-left font-normal whitespace-normal hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:ring-inset max-md:h-auto"
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
            <IconMessage aria-hidden="true" className="size-4" />
          </span>
          <span className="grid min-w-0 flex-1 gap-0.5">
            <span className="text-[13px] leading-snug font-semibold">
              {services === 1 ? "There's something new in a service you requested" : `${services} of your services have something new`}
            </span>
            <span className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-primary dark:text-chart-1">
              Open your services
              <IconArrowRight className="size-3" aria-hidden="true" />
            </span>
          </span>
        </Button>
      ) : null}
      {data && page === 1 && passed.length ? (
        <section aria-labelledby="lapsed-bids" className="border-b">
          <h3 id="lapsed-bids" className="px-4 pt-3 pb-1 text-xs font-medium text-muted-foreground">
            Passed closing date
          </h3>
          <ul className="divide-y">
            {passed.map((bid) => (
              <li key={bid.id}>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={Boolean(busy) || workspace.switching}
                  onClick={() => void openBid(activityBidHref(bid.id))}
                  className="h-auto w-full items-start justify-start gap-3 rounded-none px-4 py-3 text-left font-normal whitespace-normal hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:ring-inset disabled:cursor-default disabled:opacity-100 max-md:h-auto"
                >
                  <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-md", TONE.destructive)}>
                    <IconClock aria-hidden="true" />
                  </span>
                  <span className="grid min-w-0 flex-1 gap-0.5">
                    <span className="text-[13px] leading-snug font-semibold">Closed {workspaceDate(bid.closingAt)}</span>
                    <span className="truncate text-xs text-foreground/80">
                      {bid.reference ? `${bid.reference} · ${bid.title}` : bid.title}
                    </span>
                    <span className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-primary dark:text-chart-1">
                      Confirm submission or archive
                      <IconArrowRight className="size-3" aria-hidden="true" />
                    </span>
                  </span>
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {data?.items.length ? (
        <ul className="divide-y">
          {data.items.map((item) => (
            <Row
              key={item.bidId}
              item={item}
              disabled={Boolean(busy) || workspace.switching}
              pending={busy === item.bidId}
              onOpen={() => void review(item)}
              onDismiss={() => void update(item, "dismiss")}
            />
          ))}
        </ul>
      ) : data && !error && !(page === 1 && (passed.length || services > 0)) ? (
        <Empty className="gap-3 border-0 px-6 py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon">{off ? <IconBellOff /> : <IconChecks />}</EmptyMedia>
            <EmptyTitle className="text-sm">{off ? "Notifications are off" : "You’re all caught up"}</EmptyTitle>
            <EmptyDescription className="text-xs text-balance">
              {off
                ? "You won’t be alerted about changes or deadlines on bids in this workspace."
                : "We’ll only tell you when a saved tender changes, or a deadline or compulsory briefing on an active bid is close."}
            </EmptyDescription>
          </EmptyHeader>
          {off ? (
            <EmptyContent>
              <Button size="sm" onClick={settings}>
                Choose notifications
              </Button>
            </EmptyContent>
          ) : null}
        </Empty>
      ) : null}
    </div>
  )

  const footer = (
    <div className="flex shrink-0 items-center justify-between gap-2 border-t px-2 py-1.5">
      <Button size="sm" variant="ghost" className="text-muted-foreground" onClick={settings}>
        <IconSettings data-icon="inline-start" />
        Notification settings
      </Button>
      {data && (page > 1 || data.total > PAGE_SIZE) ? (
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <span className="px-1 tabular-nums">
            {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, data.total)} of {data.total}
          </span>
          <Button size="icon-sm" variant="ghost" aria-label="Previous page" disabled={page === 1 || Boolean(busy)} onClick={() => setPage((value) => value - 1)}>
            <IconChevronLeft />
          </Button>
          <Button size="icon-sm" variant="ghost" aria-label="Next page" disabled={page * PAGE_SIZE >= data.total || Boolean(busy)} onClick={() => setPage((value) => value + 1)}>
            <IconChevronRight />
          </Button>
        </div>
      ) : null}
    </div>
  )

  if (mobile)
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerTrigger asChild>{button}</DrawerTrigger>
        <DrawerContent
          className="max-h-[85dvh] data-[vaul-drawer-direction=bottom]:max-h-[85dvh]"
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            title.current?.focus()
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            trigger.current?.focus()
          }}
        >
          {header}
          {body}
          <div className="pb-[env(safe-area-inset-bottom)]">{footer}</div>
        </DrawerContent>
      </Drawer>
    )
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>{button}</PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>Notifications</TooltipContent>
      </Tooltip>
      <PopoverContent
        align="end"
        sideOffset={8}
        collisionPadding={16}
        aria-label="Notifications"
        className="flex max-h-[min(75dvh,36rem)] w-96 max-w-[calc(100vw-2rem)] flex-col gap-0 overflow-hidden p-0"
      >
        {header}
        {body}
        {footer}
      </PopoverContent>
    </Popover>
  )
}

const TONE: Record<ActivityTone, string> = {
  destructive: "bg-destructive/10 text-destructive",
  warning: "bg-warning-subtle text-warning dark:bg-warning/15",
  muted: "bg-muted text-muted-foreground",
}
function KindIcon({ reason, tone }: { reason: ActivityReason; tone: ActivityTone }) {
  const props = { className: "size-4", "aria-hidden": true } as const
  if (reason.kind === "cancelled") return <IconBan {...props} />
  if (reason.kind === "briefing") return <IconCalendar {...props} />
  if (reason.kind === "closing") return <IconClock {...props} />
  if (reason.kind === "todo_assigned" || reason.kind === "bid_assigned") return <IconUserPlus {...props} />
  if (reason.kind === "todo_due") return <IconListCheck {...props} />
  return tone === "warning" ? <IconAlertTriangle {...props} /> : <IconCalendarRepeat {...props} />
}

/** Extra reasons listed under the lead one before the rest are counted. */
const ALSO_LIMIT = 3

/**
 * One bid, however many things happened to it. The lead reason sets the icon
 * and the next step; anything else that applies is listed underneath.
 */
function Row({
  item,
  disabled,
  pending,
  onOpen,
  onDismiss,
}: {
  item: ActivityItem
  disabled: boolean
  pending: boolean
  onOpen: () => void
  onDismiss: () => void
}) {
  const [lead, ...rest] = item.reasons
  const message = activityMessage(lead)
  const subject = item.reference ? `${item.reference} · ${item.title}` : item.title
  return (
    <li className="group/row relative">
      <Button
        type="button"
        variant="ghost"
        disabled={disabled}
        onClick={onOpen}
        className="h-auto w-full items-start justify-start gap-3 rounded-none px-4 py-3.5 text-left font-normal whitespace-normal hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:ring-inset disabled:cursor-default disabled:opacity-100 max-md:h-auto"
      >
        <span className={cn("relative flex size-8 shrink-0 items-center justify-center rounded-md", TONE[message.tone])}>
          <KindIcon reason={lead} tone={message.tone} />
        </span>
        <span className="grid min-w-0 flex-1 gap-0.5">
          <span className="flex items-baseline gap-2">
            <span className={cn("min-w-0 flex-1 text-[13px] leading-snug", item.unread ? "font-semibold" : "font-medium text-muted-foreground")}>
              {item.unread ? <span className="sr-only">Unread: </span> : null}
              {message.title}
            </span>
            <time dateTime={item.detectedAt} className="shrink-0 text-xs text-muted-foreground tabular-nums">
              {ago(item.detectedAt)}
            </time>
          </span>
          <span className="truncate text-xs text-foreground/80" title={subject}>
            {subject}
          </span>
          <span className="text-xs leading-relaxed text-muted-foreground">{message.detail}</span>
          {rest.slice(0, ALSO_LIMIT).map((reason) => (
            <span key={reason.key} className="text-xs leading-relaxed break-words text-muted-foreground">
              <span className="font-medium text-foreground/80">Also: </span>
              {activityMessage(reason).title}
            </span>
          ))}
          {rest.length > ALSO_LIMIT ? (
            <span className="text-xs leading-relaxed text-muted-foreground">
              {rest.length - ALSO_LIMIT === 1 ? "1 more on this bid" : `${rest.length - ALSO_LIMIT} more on this bid`}
            </span>
          ) : null}
          <span className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-primary dark:text-chart-1">
            {pending ? <Spinner className="size-3" /> : null}
            {message.action}
            <IconArrowRight className="size-3" aria-hidden="true" />
          </span>
        </span>
      </Button>
      {item.unread ? <span aria-hidden="true" className="pointer-events-none absolute top-[1.35rem] left-1.5 size-1.5 rounded-full bg-primary dark:bg-chart-1" /> : null}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={`Dismiss: ${message.title}, ${item.reference || item.title}`}
            disabled={disabled}
            onClick={onDismiss}
            className="absolute right-2 bottom-2.5 text-muted-foreground opacity-100 group-focus-within/row:opacity-100 group-hover/row:opacity-100 md:opacity-0"
          >
            <IconX />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Dismiss</TooltipContent>
      </Tooltip>
    </li>
  )
}
