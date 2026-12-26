"use client"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react"
import { loadingDrawerElapsed } from "./bid-panel-loading"
import { prefersReducedMotion } from "@/lib/reduced-motion"
import {
  IconCheck,
  IconExternalLink,
  IconTrash,
  IconArchive,
  IconDots,
  IconRefresh,
  IconX
} from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription
} from "@/components/ui/dialog"
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
  DrawerClose
} from "@/components/ui/drawer"
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem
} from "@/components/ui/dropdown-menu"
import { DeadlinePassedActions, signalClass, SignalIcon } from "./bid-summary"
import { useIsMobile } from "@/hooks/use-mobile"
import {
  attentionSignals,
  briefingAttended,
  workspaceDate,
  tenderHref
} from "@/lib/workspace/presentation"
import type {
  BidOutcome,
  BidPatch,
  MutationResult,
  WorkspaceEntry
} from "@/lib/workspace/types"
import { cn } from "@/lib/utils"
import type { BidStatus } from "@/lib/workspace/statuses"
import { BidStageMenu } from "./bid-stage-menu"
import { BidAssignees } from "./people-picker"
import { useBoard } from "./workspace-board"
import { useWorkspace } from "./workspace-provider"
import { TodoList, summarizeTodos, type TodoSnapshot, type TodoSummary } from "@/lib/workspace/todos"
import { addTodo, assignTodo, listTodos, removeTodo, renameTodo, setTodoDone, setTodoDue, setTodoStatus as saveTodoStatus } from "@/lib/workspace/todo-actions"
import { readAgain } from "@/lib/read-again"
import { BidFiles } from "./bid-files"
import { BidTodos } from "./bid-todos"
import { useAccount } from "@/components/account/account-provider"
import { BidQuotes } from "@/components/quotes/bid-quotes"

type Props = {
  opener?: HTMLElement | null
  /** Opens scrolled to the to-dos. */
  atTodos?: boolean
  bid: WorkspaceEntry
  pending: boolean
  now: number
  onClose: () => void
  onPatch: (
    bid: WorkspaceEntry,
    patch: BidPatch,
    version?: number
  ) => Promise<MutationResult>
  onStage: (bid: WorkspaceEntry, status: BidStatus) => void
  onOutcome: (bid: WorkspaceEntry, outcome: BidOutcome | null) => void
  onRecordSubmission: (bid: WorkspaceEntry) => void
  onAssign: (bids: WorkspaceEntry[], add: string[], remove: string[]) => void
  onDelete: (bid: WorkspaceEntry) => void
  /** Keeps the list row's to-do summary in step with the panel. */
  onTodoCounts?: (bid: WorkspaceEntry, counts: TodoSummary) => void
}
type TodoStatus = "loading" | "ready" | "error"
export function BidPanel(props: Props) {
  const { registerLeaveGuard, switching, trackOperation } = useWorkspace()
  const mobile = useIsMobile()
  const router = useRouter()
  const leavingLock = useRef(false)
  const [leaving, setLeaving] = useState(false)
  // Every write keeps the workspace and bid the panel opened with.
  const [scope] = useState(() => ({ company: props.bid.company_id, bid: props.bid.id }))
  const [todos] = useState(() => new TodoList({
    add: (id, label) => trackOperation(addTodo(scope.company, scope.bid, id, label)),
    rename: (id, label) => trackOperation(renameTodo(scope.company, id, label)),
    setDone: (id, done) => trackOperation(setTodoDone(scope.company, id, done)),
    setStatus: (id, status) => trackOperation(saveTodoStatus(scope.company, id, status)),
    assign: (id, assigneeId) => trackOperation(assignTodo(scope.company, id, assigneeId)),
    setDue: (id, dueOn) => trackOperation(setTodoDue(scope.company, id, dueOn)),
    remove: (id) => trackOperation(removeTodo(scope.company, id))
  }, scope.bid))
  const todoState = useSyncExternalStore(todos.subscribe, todos.getSnapshot, todos.getSnapshot)
  const [todoStatus, setTodoStatus] = useState<TodoStatus>("loading")
  useEffect(() => {
    todos.activate()
    return todos.dispose
  }, [todos])
  useEffect(() => registerLeaveGuard(() => todos.settle()), [registerLeaveGuard, todos])
  // The list arrives asynchronously, so state only changes in the promise callback.
  const loadTodos = useCallback(() => {
    const token = todos.readToken()
    return readAgain(() => listTodos(scope.company, scope.bid)).catch(() => null).then((rows) => {
      if (rows) todos.load(rows, token)
      setTodoStatus((current) => rows ? "ready" : current === "ready" ? "ready" : "error")
    })
  }, [scope, todos])
  // Deleting a status moves its to-dos to another one, so they are read again.
  const statusVersion = useBoard().statuses.todo.version
  useEffect(() => {
    void loadTodos()
    // Pick up other members' changes when the person comes back to the tab.
    const refresh = () => { if (document.visibilityState === "visible") void loadTodos() }
    document.addEventListener("visibilitychange", refresh)
    return () => document.removeEventListener("visibilitychange", refresh)
  }, [loadTodos, statusVersion])
  const onTodoCounts = useRef(props.onTodoCounts)
  const latestBid = useRef(props.bid)
  useEffect(() => {
    onTodoCounts.current = props.onTodoCounts
    latestBid.current = props.bid
  })
  useEffect(() => {
    if (todoStatus !== "ready") return
    onTodoCounts.current?.(latestBid.current, summarizeTodos(todoState.items))
  }, [todoState.items, todoStatus])
  const scroller = useRef<HTMLDivElement>(null)
  const scrolled = useRef(!props.atTodos)
  useEffect(() => {
    if (scrolled.current || todoStatus === "loading" || !scroller.current) return
    scrolled.current = true
    const heading = scroller.current.querySelector("#bid-todos-heading")
    if (heading) scroller.current.scrollTop += heading.getBoundingClientRect().top - scroller.current.getBoundingClientRect().top - 16
  }, [todoStatus])
  const [expanded, setExpanded] = useState(false)
  const [opener] = useState(
    () =>
      props.opener ??
      (typeof document !== "undefined"
        ? (document.activeElement as HTMLElement | null)
        : null)
  )
  const restoreFocus = (event: Event) => {
    if (opener?.isConnected) {
      event.preventDefault()
      opener.focus()
    }
  }
  async function leave(action: () => void) {
    if (leavingLock.current) return
    leavingLock.current = true
    setLeaving(true)
    try {
      if (await todos.settle()) action()
    } finally {
      leavingLock.current = false
      setLeaving(false)
    }
  }
  const close = () => { void leave(props.onClose) }
  // Phones: carry on the placeholder's slide-in, and slide away before the bid closes.
  const [enterElapsed] = useState(() => loadingDrawerElapsed())
  const [drawerOpen, setDrawerOpen] = useState(true)
  useEffect(() => {
    if (!todoState.dirty) return
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault() }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [todoState.dirty])
  const title =
    props.bid.tender.title || props.bid.tender.tender_no || "Saved tender"
  const reference = props.bid.tender.tender_no
  const showReference = Boolean(
    reference && reference.trim().toLowerCase() !== title.trim().toLowerCase()
  )
  const description = (
    <>
      <span className="block">
        {props.bid.tender.buyer_name || "Buyer not supplied"}
      </span>
      {showReference ? (
        <span className="block text-xs">{reference}</span>
      ) : null}
    </>
  )
  const navigate = () => {
    void leave(() => router.push(tenderHref(props.bid.tender)))
  }
  const stageMenu = (
    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
      <BidStageMenu
        bid={props.bid}
        disabled={props.pending}
        onStage={props.onStage}
        onOutcome={props.onOutcome}
      />
      <BidAssignees
        ids={props.bid.assignees ?? []}
        title={title}
        align="start"
        onChange={(add, remove) => props.onAssign([props.bid], add, remove)}
      />
    </div>
  )
  const openTender = (variant: "ghost" | "outline", className?: string) => (
    <Button asChild size="sm" variant={variant} className={className}>
      <Link
        href={tenderHref(props.bid.tender)}
        onClick={(event) => {
          event.preventDefault()
          navigate()
        }}
      >
        Open tender
        <IconExternalLink data-icon="inline-end" />
      </Link>
    </Button>
  )
  // On phones the stage sits in the drawer's fixed header so it stays in reach
  // while scrolling down to the to-dos, and Open tender is the full-width (outline) action at the bottom, so the sheet's
  // own blue actions, like Record submission or Create quote, stand out.
  const stageRow = (
    <div className="flex flex-wrap items-center justify-between gap-2">
      {stageMenu}
      {openTender("ghost")}
    </div>
  )
  const header = (
    <>
      <div className={mobile ? undefined : "pr-7"}>
        {mobile ? (
          <DrawerClose asChild>
            {/* Floated so the title wraps under it and uses the drawer's full width. */}
            <Button
              size="icon-sm"
              variant="ghost"
              className="float-right -mt-1 -mr-2 ml-2"
              aria-label="Close"
              onClick={(event) => {
                event.preventDefault()
                close()
              }}
            >
              <IconX />
            </Button>
          </DrawerClose>
        ) : null}
        {mobile ? (
          <DrawerTitle
            title={title}
            className={cn(
              !expanded && "line-clamp-3",
              "break-words text-left text-lg font-semibold leading-snug"
            )}
          >
            {title}
          </DrawerTitle>
        ) : (
          <DialogTitle
            title={title}
            className={cn(
              !expanded && "line-clamp-3",
              "break-words text-lg font-semibold leading-snug"
            )}
          >
            {title}
          </DialogTitle>
        )}
        {title.length > 100 ? (
          <Button
            size="sm"
            variant="ghost"
            className="mt-1 px-0 text-sm"
            aria-expanded={expanded}
            onClick={() => setExpanded((value) => !value)}
          >
            {expanded ? "Show less" : "Show full title"}
          </Button>
        ) : null}
      </div>
      {mobile ? (
        <DrawerDescription className="text-left text-xs leading-relaxed">
          {description}
        </DrawerDescription>
      ) : (
        <DialogDescription className="text-xs leading-relaxed">
          {description}
        </DialogDescription>
      )}
    </>
  )
  const body = (
    <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 short:flex-none short:overflow-visible sm:px-6">
      <Preparation
        key={props.bid.id}
        {...props}
        todos={todos}
        todoState={todoState}
        todoStatus={todoStatus}
        onRetryTodos={() => {
          setTodoStatus("loading")
          void loadTodos()
        }}
        leaving={leaving || switching}
        stageRow={mobile ? null : stageRow}
        onOpen={(href) => { void leave(() => router.push(href)) }}
        onLeave={(href) => { void leave(() => window.location.assign(href)) }}
      />
    </div>
  )
  if (mobile)
    return (
      <Drawer
        open={drawerOpen}
        onOpenChange={(open) => {
          if (open) return
          // Vaul reports the close on a fixed 500ms timer, so with reduced
          // motion (no slide) the bid closes at once instead.
          void leave(
            prefersReducedMotion() ? props.onClose : () => setDrawerOpen(false)
          )
        }}
        onAnimationEnd={(shown) => {
          if (!shown) props.onClose()
        }}
      >
        <DrawerContent
          enterElapsed={drawerOpen ? enterElapsed : 0}
          className="h-[90dvh] data-[vaul-drawer-direction=bottom]:max-h-[90dvh] short:overflow-y-auto [&_button:not(:disabled)]:cursor-pointer [&_button:disabled]:cursor-not-allowed"
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={restoreFocus}
        >
          <DrawerHeader className="max-h-[40dvh] shrink-0 overflow-y-auto gap-1.5 border-b px-4 pb-3 text-left short:max-h-none">
            {header}
            <div className="pt-1">{stageMenu}</div>
          </DrawerHeader>
          {body}
          <div className="shrink-0 border-t px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {openTender("outline", "w-full")}
          </div>
        </DrawerContent>
      </Drawer>
    )
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <DialogContent
        className="flex max-h-[calc(90dvh-var(--keyboard-height,0px))] flex-col gap-0 overflow-hidden p-0 short:block short:overflow-y-auto sm:max-w-2xl [&_button:not(:disabled)]:cursor-pointer [&_button:disabled]:cursor-not-allowed"
        onCloseAutoFocus={restoreFocus}
      >
        <DialogHeader className="max-h-[30dvh] shrink-0 overflow-y-auto gap-1.5 border-b px-6 py-4 short:max-h-none">
          {header}
        </DialogHeader>
        {body}
      </DialogContent>
    </Dialog>
  )
}
function Preparation({
  bid,
  pending,
  now,
  onPatch,
  onRecordSubmission,
  onDelete,
  todos,
  todoState,
  todoStatus,
  onRetryTodos,
  leaving,
  onOpen,
  onLeave,
  stageRow
}: Props & {
  stageRow: ReactNode
  todos: TodoList
  todoState: TodoSnapshot
  todoStatus: TodoStatus
  onRetryTodos: () => void
  leaving: boolean
  onOpen: (href: string) => void
  /** For the Fill in screen: a full page load, so the browser itself warns about unsaved work on the way back. */
  onLeave: (href: string) => void
}) {
  const { account } = useAccount()
  const quotesCompany = account.status === "signed-in" && account.workspace.quotesEnabled ? account.workspace.id : null
  const signals = attentionSignals(bid, now)
  const attended = briefingAttended(bid)
  return (
    <div className="space-y-5">
      {stageRow}
      {signals.length ? (
        <div className="space-y-2">
          {signals.map((signal) => (
            <Alert
              key={signal.kind}
              className={cn(
                "py-2",
                signal.kind === "source" && "rounded-none bg-transparent px-0 ring-0",
                signalClass(signal.kind)
              )}
            >
              <SignalIcon kind={signal.kind} />
              <AlertDescription className={cn("text-xs", signalClass(signal.kind))}>
                {signal.text}
                {signal.passed ? (
                  <div className="mt-2">
                    <DeadlinePassedActions
                      disabled={pending}
                      onRecordSubmission={() => onRecordSubmission(bid)}
                    />
                  </div>
                ) : null}
                {signal.kind === "deadline" ? (
                  <div className="mt-1 space-y-1">
                    <p>
                      Previous: {workspaceDate(bid.acknowledged_closing_at)}
                      <br />
                      Current: {workspaceDate(bid.tender.closing_at)}
                    </p>
                    <Button
                      size="sm"
                      disabled={pending}
                      onClick={() =>
                        void onPatch(bid, { acknowledge_deadline: true })
                      }
                    >
                      Acknowledge change
                    </Button>
                  </div>
                ) : null}
              </AlertDescription>
            </Alert>
          ))}
        </div>
      ) : null}
      <dl className="grid gap-4 text-xs sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground">Official closing time</dt>
          <dd className="mt-1 leading-relaxed">
            {workspaceDate(bid.tender.closing_at)}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Briefing</dt>
          <dd className="mt-1 leading-relaxed">
            {workspaceDate(bid.tender.briefing_datetime)}
            {bid.tender.compulsory_briefing ? (
              <Badge variant="secondary" className="ml-1 align-middle">
                Compulsory
              </Badge>
            ) : null}
            {bid.tender.compulsory_briefing ? (
              <span className="mt-1 flex flex-wrap items-center gap-1">
                {attended ? (
                  <>
                    <span className="inline-flex items-center gap-1 font-medium text-success">
                      <IconCheck aria-hidden="true" className="size-3.5" />
                      Attended
                    </span>
                    <Button
                      size="sm"
                      variant="link"
                      className="px-1 text-sm"
                      disabled={pending || leaving}
                      aria-label="Undo briefing attended"
                      onClick={() =>
                        void onPatch(bid, { briefing_attended_at: null })
                      }
                    >
                      Undo
                    </Button>
                  </>
                ) : (
                  <Button
                    size="sm"
                    className="text-sm"
                    disabled={pending || leaving}
                    onClick={() =>
                      void onPatch(bid, {
                        briefing_attended_at: new Date().toISOString()
                      })
                    }
                  >
                    Mark attended
                  </Button>
                )}
              </span>
            ) : null}
          </dd>
        </div>
      </dl>
      {bid.submitted_at ? (
        <div className="text-xs">
          <p className="font-medium">
            Submitted {workspaceDate(bid.submitted_at)}
          </p>
          {bid.submission_reference ? (
            <p className="mt-1 break-words text-muted-foreground">
              Reference: {bid.submission_reference}
            </p>
          ) : null}
          <p className="mt-1 text-muted-foreground">
            Recorded by you. OpenBids does not submit bids.
          </p>
        </div>
      ) : null}
      {quotesCompany ? <BidQuotes companyId={quotesCompany} bidId={bid.id} disabled={leaving} prepare={() => todos.settle()} navigate={onOpen} /> : null}
      <BidTodos
        list={todos}
        state={todoState}
        status={todoStatus}
        disabled={leaving}
        onRetry={onRetryTodos}
        closingAt={bid.tender.closing_at}
        now={now}
      />
      <BidFiles
        companyId={bid.company_id}
        bidId={bid.id}
        ocid={bid.tender_ocid}
        closed={Boolean(bid.tender.closing_at && Date.parse(bid.tender.closing_at) < now)}
        now={now}
        disabled={leaving}
        onLeave={onLeave}
      />
      <div className="flex justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" variant="ghost" disabled={pending}>
              <IconDots data-icon="inline-start" />
              More actions
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              disabled={pending}
              onSelect={() => void onPatch(bid, { archive: !bid.archived_at })}
            >
              {bid.archived_at ? <IconRefresh /> : <IconArchive />}
              {bid.archived_at ? "Restore to workspace" : "Archive bid"}
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              disabled={pending}
              onSelect={() => onDelete(bid)}
            >
              <IconTrash />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  )
}
