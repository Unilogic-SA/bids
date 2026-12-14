"use client"
import Link from "next/link"
import dynamic from "next/dynamic"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import {
  IconPlus,
  IconSearch,
  IconRefresh
} from "@tabler/icons-react"
import { toast } from "sonner"
import { PageBody, PageHeader, PAGE_CONTAINER } from "@/components/page-header"
import { onReturn } from "@/lib/on-return"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { DateTimeInput } from "@/components/date-input"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  Empty,
  EmptyHeader,
  EmptyTitle,
  EmptyDescription,
  EmptyContent
} from "@/components/ui/empty"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from "@/components/ui/dialog"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useAccount } from "@/components/account/account-provider"
import { useWorkspace } from "./workspace-provider"
import { GuestImportPrompt } from "./guest-import-prompt"
import { ProfilePrompt } from "./profile-prompt"
import { BidQuotesProvider } from "@/components/quotes/bid-quote-chip"
import { OutcomeQuoteField } from "@/components/quotes/outcome-quote-option"
import { updateQuote } from "@/lib/quotes/actions"
import { followOutcome, type outcomeQuoteOffer } from "@/lib/quotes/outcome"
import { WorkspaceList } from "./workspace-list"
import { BidPanelLoading } from "./bid-panel-loading"
import { WorkspaceSkeleton, WorkspaceRowsSkeleton } from "./workspace-skeleton"
import { WorkspaceFilterMenu } from "./workspace-filter-menu"
import { MyTodosView, useMyTodos } from "./my-todos"
import { useTableView, ViewMenu } from "./table-view"
import { WorkspaceBoard } from "./workspace-board"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { assignBids } from "@/lib/workspace/status-actions"
import { DEFAULT_STATUSES, type BidStatus, type StatusKind, type StatusList } from "@/lib/workspace/statuses"

import {
  OUTCOME_LABELS,
  type BidOutcome,
  type BidPatch,
  type MutationResult,
  type WorkspaceEntry,
  type WorkspacePage
} from "@/lib/workspace/types"
import {
  clearWorkspaceFilters,
  workspacePagination,
  workspaceListQuery,
  workspaceStateQuery
} from "@/lib/workspace/client-state"
import { parseWorkspaceFilters } from "@/lib/workspace/validation"
import type { TodoMember, TodoSummary } from "@/lib/workspace/todos"
import { loadWorkspaceMembers } from "@/lib/workspace/invitation-actions"
import {
  fromSastInput,
  sastInput,
  workspaceMutationMessage,
  workspaceUndoPatch
} from "@/lib/workspace/presentation"
import { fetchAgain, readAgain } from "@/lib/read-again"
const BidPanel = dynamic(
  () => import("./bid-panel").then((module) => module.BidPanel),
  { loading: () => <BidPanelLoading /> }
)
const NewTodoDialog = dynamic(() => import("./new-todo-dialog").then((module) => module.NewTodoDialog), { ssr: false })
type Confirmation = {
  bid: WorkspaceEntry
  kind: "submit" | "backward" | "outcome" | "delete"
  /** Where the bid goes, for submit and backward. */
  status?: BidStatus
  outcome?: BidOutcome | null
}
/** People being put on bids, or taken off, shown before it is saved. */
type AssignOp = { bids: string[]; add: string[]; remove: string[] }
const withPeople = (bid: WorkspaceEntry, ops: AssignOp[]) => {
  const mine = ops.filter((op) => op.bids.includes(bid.id))
  if (!mine.length) return bid
  const assignees = mine.reduce(
    (people, op) => [...people.filter((id) => !op.remove.includes(id)), ...op.add.filter((id) => !people.includes(id))],
    bid.assignees ?? []
  )
  return { ...bid, assignees }
}
const emptyPage: WorkspacePage = {
  items: [],
  total: 0,
  counts: {},
  statuses: DEFAULT_STATUSES
}
export function WorkspaceClient() {
  const { account, refreshAccount } = useAccount()
  const workspace = useWorkspace()
  const search = useSearchParams()
  const router = useRouter()
  const query = search.toString()
  const listQuery = workspaceListQuery(query)
  const filters = useMemo(
    () => parseWorkspaceFilters(new URLSearchParams(listQuery)),
    [listQuery]
  )
  const [page, setPage] = useState<WorkspacePage>(emptyPage)
  const [loading, setLoading] = useState(true)
  const [loadedQuery, setLoadedQuery] = useState<string | null>(null)
  const loadedQueryRef = useRef<string | null>(null)
  const [error, setError] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const [selected, setSelected] = useState<WorkspaceEntry | null>(null)
  const [dismissedId, setDismissedId] = useState<string | null>(null)
  const [selectionError, setSelectionError] = useState(false)
  const [pending, setPending] = useState(new Set<string>())
  const [optimistic, setOptimistic] = useState<Record<string, Pick<WorkspaceEntry, "stage" | "status">>>({})
  const [assigning, setAssigning] = useState<AssignOp[]>([])
  const assignQueue = useRef<Promise<unknown>>(Promise.resolve())
  const [view, setView] = useTableView<{ assignee: boolean }>("bids", { assignee: true })
  const [addingTodo, setAddingTodo] = useState(false)
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)
  // Recording an outcome can move the bid's sent quote along (#162).
  const [quoteOffer, setQuoteOffer] = useState<ReturnType<typeof outcomeQuoteOffer>>(null)
  const [followQuote, setFollowQuote] = useState(true)
  const [quoteRefresh, setQuoteRefresh] = useState(0)
  const [submitted, setSubmitted] = useState(() => sastInput())
  const [reference, setReference] = useState("")
  const [now, setNow] = useState(() => Date.now())
  const [searchDraft, setSearchDraft] = useState({
    query: filters.q,
    value: filters.q
  })
  const draftSearch =
    searchDraft.query === filters.q ? searchDraft.value : filters.q
  const patchLocks = useRef(new Set<string>())
  const confirmationLock = useRef(false)
  const [opener, setOpener] = useState<HTMLElement | null>(null)
  const selectedRequest = useRef(0)
  const selectedRef = useRef<WorkspaceEntry | null>(null)
  const { identity, revision, accountGuard } = workspace
  useEffect(() => {
    const clock = setInterval(() => setNow(Date.now()), 60000)
    return () => clearInterval(clock)
  }, [])
  useEffect(() => {
    if (!identity) return
    const controller = new AbortController()
    const current = accountGuard()
    const load = async () => {
      if (loadedQueryRef.current !== listQuery) setLoading(true)
      setError(false)
      try {
        const params = new URLSearchParams(listQuery)
        params.set("company", workspace.companyId!)
        const response = await fetchAgain(`/api/workspace?${params}`, {
          cache: "no-store",
          credentials: "same-origin",
          signal: controller.signal
        })
        if (response.status === 403) refreshAccount()
        if (!response.ok) throw new Error("Workspace unavailable")
        const data = (await response.json()) as WorkspacePage
        const lastPage = Math.max(1, Math.ceil(data.total / 50))
        if (
          filters.page > lastPage &&
          current() &&
          !controller.signal.aborted
        ) {
          const corrected = new URLSearchParams(window.location.search)
          corrected.set("page", String(lastPage))
          router.replace(`/workspace?${corrected}`, { scroll: false })
          return
        }
        if (!controller.signal.aborted && current()) {
          setPage(data)
          loadedQueryRef.current = listQuery
          setLoadedQuery(listQuery)
          setLoading(false)
        }
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return
        if (current()) {
          setError(true)
          setLoading(false)
        }
      }
    }
    void load()
    return () => controller.abort()
  }, [listQuery, identity, revision, refresh, accountGuard, router, filters, workspace.companyId, refreshAccount])
  // People who can be given a bid or a to-do.
  const [team, setTeam] = useState<{ company: string; members: TodoMember[] } | null>(null)
  // The workspace whose roster couldn't be read, so pickers can say so instead of waiting.
  const [teamFailed, setTeamFailed] = useState<string | null>(null)
  // Bumped by the person picker's Try again.
  const [teamAttempt, setTeamAttempt] = useState(0)
  useEffect(() => {
    const company = workspace.companyId
    if (!identity || !company) return
    let live = true
    let latest = 0
    // A failed read keeps the last roster, and the next focus or refresh tries again.
    const load = () => {
      const request = ++latest
      void readAgain(() => loadWorkspaceMembers(company))
        .catch(() => null)
        .then((value) => {
          if (!live || request !== latest) return
          if (!value) return setTeamFailed(company)
          setTeamFailed(null)
          setTeam({
            company,
            members: value.members.map((member) => ({
              id: member.userId,
              name: member.displayName?.trim() || member.email || "Workspace member",
              avatarUrl: member.avatarUrl ?? null
            }))
          })
        })
    }
    load()
    const stop = onReturn(load)
    return () => {
      live = false
      stop()
    }
  }, [identity, workspace.companyId, revision, refresh, teamAttempt])
  const retryMembers = useCallback(() => setTeamAttempt((value) => value + 1), [])
  const members = team && team.company === workspace.companyId ? team.members : null
  const membersFailed = !members && teamFailed !== null && teamFailed === workspace.companyId
  const me = account.status === "signed-in" ? account.user.id : null
  const roster = useMemo(() => ({ members, failed: membersFailed, retry: retryMembers, me }), [members, membersFailed, retryMembers, me])
  const selectedId = search.get("bid")
  const tab = search.get("tab") === "todos" ? "todos" : "bids"
  // Ticking in My to-dos changes the bid list's counts; refresh it on the way back.
  const listStale = useRef(false)
  const panelOpen = Boolean(selectedId && dismissedId !== selectedId)
  const myTodos = useMyTodos(
    workspace.companyId,
    identity,
    `${revision}:${refresh}:${tab}:${panelOpen ? "open" : "closed"}`,
    () => {
      listStale.current = true
    }
  )
  const solo = myTodos.solo ?? members?.length === 1
  if (dismissedId && selectedId !== dismissedId) setDismissedId(null)
  useEffect(() => {
    if (!identity || !selectedId || dismissedId === selectedId) return
    const request = ++selectedRequest.current
    const controller = new AbortController()
    const current = accountGuard()
    const load = async () => {
      setSelectionError(false)
      try {
        const response = await fetchAgain(
          `/api/workspace?company=${workspace.companyId}&bid=${encodeURIComponent(selectedId)}`,
          {
            cache: "no-store",
            credentials: "same-origin",
            signal: controller.signal
          }
        )
        if (response.status === 403) refreshAccount()
        if (!response.ok) throw new Error("Bid unavailable")
        const bid = (await response.json()) as WorkspaceEntry
        if (
          current() &&
          !controller.signal.aborted &&
          request === selectedRequest.current
        ) {
          selectedRef.current = bid
          setSelected(bid)
        }
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return
        if (current() && request === selectedRequest.current)
          setSelectionError(true)
      }
    }
    void load()
    return () => controller.abort()
  }, [selectedId, dismissedId, identity, revision, refresh, accountGuard, workspace.companyId, refreshAccount])
  function changeFilter(name: string, value: string) {
    const params = new URLSearchParams(query)
    if (value) params.set(name, value)
    else params.delete(name)
    params.delete("page")
    router.replace(`/workspace?${params}`, { scroll: false })
  }
  function changeTab(value: string) {
    const params = new URLSearchParams(query)
    params.delete("bid")
    if (value === "todos") params.set("tab", "todos")
    else {
      params.delete("tab")
      if (listStale.current) {
        listStale.current = false
        setRefresh((previous) => previous + 1)
      }
    }
    router.replace(`/workspace?${params}`, { scroll: false })
  }
  function openBidById(id: string) {
    selectedRequest.current++
    setDismissedId(null)
    setOpener(document.activeElement as HTMLElement | null)
    const params = new URLSearchParams(query)
    params.set("bid", id)
    router.replace(`/workspace?${params}`, { scroll: false })
  }
  function openBid(bid: WorkspaceEntry) {
    selectedRequest.current++
    setDismissedId(null)
    setOpener(document.activeElement as HTMLElement | null)
    selectedRef.current = bid
    setSelected(bid)
    const params = new URLSearchParams(query)
    params.set("bid", bid.id)
    router.replace(`/workspace?${params}`, { scroll: false })
  }
  function closeBid() {
    selectedRequest.current++
    setDismissedId(selectedId)
    selectedRef.current = null
    setSelected(null)
    const params = new URLSearchParams(query)
    params.delete("bid")
    router.replace(`/workspace?${params}`, { scroll: false })
  }
  async function patch(
    bid: WorkspaceEntry,
    changes: BidPatch,
    version = bid.version,
    undoable = true
  ): Promise<MutationResult> {
    if (patchLocks.current.has(bid.id))
      return {
        ok: false,
        code: "unavailable",
        message: "This bid is already being updated."
      }
    patchLocks.current.add(bid.id)
    const current = accountGuard()
    setPending((previous) => new Set(previous).add(bid.id))
    const { stage: nextStage, status: nextStatus = null } = changes
    if (nextStage && (nextStage !== "submitted" || bid.stage === "submitted"))
      setOptimistic((previous) => ({ ...previous, [bid.id]: { stage: nextStage, status: nextStatus } }))
    let result: MutationResult
    try {
      result = await workspace.update(bid.id, version, changes)
    } catch {
      result = {
        ok: false,
        code: "unavailable",
        message: "Your change could not be saved. Please retry."
      }
    } finally {
      patchLocks.current.delete(bid.id)
    }
    if (current()) {
      setPending((previous) => {
        const next = new Set(previous)
        next.delete(bid.id)
        return next
      })
      setOptimistic((previous) => {
        const next = { ...previous }
        delete next[bid.id]
        return next
      })
      const updated = result.ok ? result.bid : result.bid
      const entry = updated ? { ...bid, ...updated } : null
      if (entry) {
        setPage((previous) => ({
          ...previous,
          items: previous.items.map((item) =>
            item.id === bid.id ? entry : item
          )
        }))
        if (selectedRef.current?.id === bid.id) {
          selectedRef.current = entry
          setSelected(entry)
        }
      }
      if (!result.ok) {
        toast.error(result.message)
        setRefresh((previous) => previous + 1)
      } else {
        const undo = undoable && entry ? workspaceUndoPatch(bid, changes) : null
        const moved = page.statuses.bid.statuses.find((status) => status.id === changes.status)
        toast.success(workspaceMutationMessage(changes, moved?.label), {
          action: undo && entry
            ? { label: "Undo", onClick: () => void patch(entry, undo, entry.version, false) }
            : undefined
        })
      }
    }
    return result
  }
  function todoCounts(bid: WorkspaceEntry, counts: TodoSummary) {
    const apply = (item: WorkspaceEntry) =>
      item.id === bid.id &&
      (item.todo_total !== counts.todo_total ||
        item.todo_open !== counts.todo_open ||
        item.todo_next_due !== counts.todo_next_due ||
        item.todo_assignees.join() !== counts.todo_assignees.join())
        ? { ...item, ...counts }
        : item
    setPage((previous) => {
      const items = previous.items.map(apply)
      return items.some((item, index) => item !== previous.items[index]) ? { ...previous, items } : previous
    })
    if (selectedRef.current?.id === bid.id) {
      const next = apply(selectedRef.current)
      if (next !== selectedRef.current) {
        selectedRef.current = next
        setSelected(next)
      }
    }
  }
  function stage(bid: WorkspaceEntry, status: BidStatus) {
    const submitting = status.group === "submitted"
    // Moving between statuses on the same side of a submission asks nothing.
    if (submitting === (bid.stage === "submitted")) return void patch(bid, { stage: status.group, status: status.id })
    if (submitting) {
      setSubmitted(sastInput())
      setReference("")
    }
    setConfirmation({ bid, kind: submitting ? "submit" : "backward", status })
  }
  const recordSubmission = (bid: WorkspaceEntry) => stage(bid, page.statuses.bid.statuses.find((status) => status.id === "submitted")!)
  /** Shows at once; changes save one after another, so the last tick wins. */
  function assign(bids: WorkspaceEntry[], add: string[], remove: string[]) {
    const companyId = workspace.companyId
    if (!companyId) return
    const op: AssignOp = { bids: bids.map((bid) => bid.id), add, remove }
    const current = accountGuard()
    setAssigning((previous) => [...previous, op])
    assignQueue.current = assignQueue.current.then(async () => {
      if (!current()) return
      const result = await workspace.trackOperation(assignBids(companyId, op.bids, add, remove)).catch(() => null)
      if (!current()) return
      if (result?.ok) {
        setPage((previous) => ({ ...previous, items: previous.items.map((item) => withPeople(item, [op])) }))
        if (selectedRef.current) {
          selectedRef.current = withPeople(selectedRef.current, [op])
          setSelected(selectedRef.current)
        }
      } else toast.error(result?.message ?? "That couldn’t be saved. Try again.")
      setAssigning((previous) => previous.filter((entry) => entry !== op))
      setRefresh((previous) => previous + 1)
    })
  }
  function statusesSaved(kind: StatusKind, list: StatusList) {
    setPage((previous) => ({ ...previous, statuses: { ...previous.statuses, [kind]: list } }))
    if (kind === "bid" && filters.stage !== "all" && !list.statuses.some((status) => status.id === filters.stage)) changeFilter("stage", "")
    // Bids and to-dos on a deleted status have moved.
    setRefresh((previous) => previous + 1)
  }
  function outcome(bid: WorkspaceEntry, value: BidOutcome | null) {
    setFollowQuote(true)
    setConfirmation({ bid, kind: "outcome", outcome: value })
  }
  async function confirm() {
    if (!confirmation || confirmationLock.current) return
    confirmationLock.current = true
    try {
      const { bid, kind } = confirmation
      const current = accountGuard()
      if (kind === "delete") {
        setPending((previous) => new Set(previous).add(bid.id))
        const result = await workspace.remove(bid.id, bid.version)
        if (!current()) return
        setPending((previous) => {
          const next = new Set(previous)
          next.delete(bid.id)
          return next
        })
        if (!result.ok) {
          toast.error(result.message)
          return
        }
        setConfirmation(null)
        closeBid()
        toast.success("Bid permanently deleted")
        return
      }
      const changes: BidPatch =
        kind === "submit"
          ? {
              stage: "submitted",
              status: confirmation.status?.id ?? "submitted",
              submitted_at: fromSastInput(submitted),
              submission_reference: reference || null
            }
          : kind === "backward"
            ? { stage: confirmation.status!.group, status: confirmation.status!.id }
            : { outcome: confirmation.outcome ?? null }
      // The offer the dialog showed, taken before the dialog closes.
      const offer = kind === "outcome" && followQuote ? quoteOffer : null
      const result = await patch(bid, changes)
      if (result.ok && current()) setConfirmation(null)
      // The outcome is saved first; a quote that doesn't follow never undoes it.
      if (result.ok && offer && workspace.companyId) {
        const companyId = workspace.companyId
        const failed = await followOutcome(offer, (id, version, status) => updateQuote(companyId, id, version, { status }))
        if (!current()) return
        if (failed) toast.error(failed)
        setQuoteRefresh((previous) => previous + 1)
      }
    } finally {
      confirmationLock.current = false
    }
  }
  function changeState(value: string) {
    if (value !== "active" && value !== "completed" && value !== "archived")
      return
    router.replace(`/workspace?${workspaceStateQuery(query, value)}`, {
      scroll: false
    })
  }
  function clearFilters() {
    setSearchDraft({ query: "", value: "" })
    router.replace(`/workspace?${clearWorkspaceFilters(query)}`, {
      scroll: false
    })
  }
  const pagination = workspacePagination(
    page.total,
    filters.page,
    page.items.length
  )
  const confirmationPending = Boolean(
    confirmation && pending.has(confirmation.bid.id)
  )
  const shown = (bid: WorkspaceEntry) => withPeople({ ...bid, ...optimistic[bid.id] }, assigning)
  const items = page.items.map(shown)
  const filtered = Boolean(filters.q || filters.stage !== "all" || filters.week || filters.assignee)
  if (account.status === "loading") return <WorkspaceSkeleton />
  if (account.status === "unavailable")
    return (
      <main className={cn(PAGE_CONTAINER, "py-8")}>
        <Alert>
          <AlertDescription>
            {account.message}
            <Button
              className="ml-3"
              size="sm"
              onClick={() => refreshAccount()}
            >
              Retry account
            </Button>
          </AlertDescription>
        </Alert>
      </main>
    )
  if (account.status === "signed-out")
    return (
      <main className={cn(PAGE_CONTAINER, "py-8")}>
        <Empty className="items-start justify-start gap-3 px-0 text-left">
          <EmptyHeader className="max-w-xl items-start gap-2">
            <EmptyTitle className="text-2xl font-semibold">
              <h1>Your bid workspace</h1>
            </EmptyTitle>
            <EmptyDescription className="text-sm leading-6">
              Sign in to save tenders, prepare responses and track your bids
              across devices.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent className="flex-row flex-wrap items-start">
            <Button asChild>
              <Link href="/sign-in?next=%2Fworkspace">Sign in</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/">Discover tenders</Link>
            </Button>
          </EmptyContent>
        </Empty>
      </main>
    )
  return (
    <TooltipProvider delayDuration={250}>
      <WorkspaceBoard statuses={page.statuses} roster={roster} onStatuses={statusesSaved}>
      <BidQuotesProvider refreshKey={`${identity}:${revision}:${refresh}:${quoteRefresh}`}>
      <main inert={workspace.switching} className="w-full min-w-0 [&_button:not([data-workspace-control]):not([data-workspace-open]):not(:disabled)]:cursor-pointer [&_button:disabled]:cursor-not-allowed">
        <PageHeader
          title={tab === "todos" ? (solo ? "To-dos" : "My to-dos") : "Bids"}
          actions={
            tab === "todos" ? (
              <Button size="sm" onClick={() => setAddingTodo(true)}>
                <IconPlus data-icon="inline-start" />
                New to-do
              </Button>
            ) : (
              <Button asChild size="sm">
                <Link href="/">Browse tenders</Link>
              </Button>
            )
          }
        />
        <PageBody>
        <GuestImportPrompt />
        <ProfilePrompt />
        <Tabs value={tab} onValueChange={changeTab}>
          <TabsList variant="line" aria-label="Bids or to-dos" className="-ml-1 justify-start">
            <TabsTrigger value="bids" className="flex-none">
              Bids
            </TabsTrigger>
            <TabsTrigger value="todos" className="flex-none gap-1.5">
              {solo ? "To-dos" : "My to-dos"}
              {myTodos.mine ? (
                <Badge variant="secondary" className="h-5 min-w-5 px-1.5 tabular-nums">
                  {myTodos.mine}
                </Badge>
              ) : null}
            </TabsTrigger>
          </TabsList>
        </Tabs>
        {tab === "todos" && workspace.companyId ? (
          <MyTodosView
            key={identity}
            todos={myTodos}
            ready={loadedQuery !== null || error}
            now={now}
            onOpenBid={openBidById}
            onNew={() => setAddingTodo(true)}
          />
        ) : (
        <>
        <form
          className="flex flex-wrap items-center gap-2 md:flex-nowrap"
          onSubmit={(event) => {
            event.preventDefault()
            changeFilter("q", draftSearch)
          }}
        >
          <div className="relative w-full min-w-0 sm:w-auto sm:flex-1 sm:min-w-52 lg:max-w-80">
            <IconSearch className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={draftSearch}
              onChange={(event) =>
                setSearchDraft({ query: filters.q, value: event.target.value })
              }
              type="search"
              enterKeyHint="search"
              aria-label="Search your workspace"
              aria-description="Press Enter to search"
              placeholder="Search your workspace"
              className="pl-8"
              maxLength={200}
            />
          </div>
          <span role="status" className="sr-only">
            {loading && loadedQuery === listQuery ? "Updating…" : ""}
          </span>
          <ToggleGroup
            type="single"
            spacing={0}
            value={filters.state}
            onValueChange={changeState}
            aria-label="Show bids"
            className="w-full rounded-lg bg-muted p-1 sm:w-auto"
          >
            {(
              [
                ["active", "Active"],
                ["completed", "Done"],
                ["archived", "Archived"]
              ] as const
            ).map(([value, label]) => (
              <ToggleGroupItem
                key={value}
                value={value}
                className="h-8 flex-1 rounded-md! px-3 text-muted-foreground hover:bg-transparent hover:text-foreground data-[state=on]:bg-card data-[state=on]:text-foreground data-[state=on]:shadow-2xs max-md:h-9 sm:flex-none"
              >
                {label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <WorkspaceFilterMenu
            statuses={page.statuses.bid.statuses}
            status={filters.stage}
            counts={page.counts}
            loading={loadedQuery !== listQuery && !error}
            week={filters.week}
            onSelect={(value) =>
              changeFilter("stage", value === "all" ? "" : value)
            }
            mine={solo ? null : Boolean(filters.assignee)}
            onWeekChange={(week) => changeFilter("week", week ? "1" : "")}
            onMineChange={(mine) => changeFilter("assignee", mine && me ? me : "")}
          />
          <ViewMenu columns={[{ id: "assignee", label: "Assignee", shown: view.assignee }]} onColumn={(_, on) => setView({ assignee: on })} />
          {filtered ? (
            <Button
              type="button"
              variant="ghost"
              onClick={clearFilters}
            >
              Clear filters
            </Button>
          ) : null}
        </form>
        {error ? (
          <Alert>
            <AlertDescription>
              Your workspace could not be loaded. Your saved work is kept.
              <Button
                size="sm"
                variant="outline"
                className="ml-2"
                onClick={() => setRefresh((value) => value + 1)}
              >
                Retry
              </Button>
            </AlertDescription>
          </Alert>
        ) : null}
        {!error && loadedQuery !== listQuery ? (
          <WorkspaceRowsSkeleton />
        ) : error && loadedQuery !== listQuery ? null : !error &&
          !items.length ? (
          <Empty className="items-start justify-start gap-3 px-0 py-8 text-left">
            <EmptyHeader className="max-w-md items-start">
              <EmptyTitle>
                {filtered
                  ? "No matching bids"
                  : filters.state === "active"
                    ? "Save a tender to get started"
                    : filters.state === "completed"
                      ? "No done bids yet"
                      : "No archived bids"}
              </EmptyTitle>
              {filtered || filters.state === "active" ? (
                <EmptyDescription>
                  {filtered
                    ? "Adjust your search or clear the filters."
                    : "Save a tender to prepare your response here."}
                </EmptyDescription>
              ) : null}
            </EmptyHeader>
            {filtered ? (
              <Button size="sm" variant="outline" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : filters.state === "active" ? (
              <Button asChild size="sm" variant="outline">
                <Link href="/">Browse tenders</Link>
              </Button>
            ) : null}
          </Empty>
        ) : (
          <WorkspaceList
            key={`${identity}:${listQuery}`}
            selectionDisabled={loading || error}
            onChanged={() => setRefresh((value) => value + 1)}
            items={items}
            pending={pending}
            now={now}
            onOpen={openBid}
            onStage={stage}
            onOutcome={outcome}
            onRecordSubmission={recordSubmission}
            onArchive={(bid) => void patch(bid, { archive: true })}
            onAssign={assign}
            assignees={view.assignee}
          />
        )}
        {loadedQuery === listQuery && !error ? (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-2">
              <span>
                {page.total > 50 ? `${pagination.start}–${pagination.end} of ` : null}
                {page.total} bid
                {page.total === 1 ? "" : "s"}
              </span>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={loading}
                onClick={() => setRefresh((value) => value + 1)}
              >
                <IconRefresh className={loading ? "animate-spin" : undefined} />
                {loading ? "Updating…" : "Refresh"}
              </Button>
            </span>
            {page.total > 50 ? (
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={filters.page === 1 || loading}
                  onClick={() => {
                    const params = new URLSearchParams(query)
                    params.set("page", String(filters.page - 1))
                    router.replace(`/workspace?${params}`, { scroll: false })
                  }}
                >
                  Previous
                </Button>
                <span>
                  Page {filters.page} of {pagination.pages}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={filters.page * 50 >= page.total || loading}
                  onClick={() => {
                    const params = new URLSearchParams(query)
                    params.set("page", String(filters.page + 1))
                    router.replace(`/workspace?${params}`, { scroll: false })
                  }}
                >
                  Next
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}
        </>
        )}
        {selectedId &&
        dismissedId !== selectedId &&
        selected?.id === selectedId ? (
          <BidPanel
            key={selected.id}
            bid={shown(selected)}
            opener={opener}
            pending={pending.has(selected.id)}
            now={now}
            onClose={closeBid}
            onPatch={patch}
            onStage={stage}
            onOutcome={outcome}
            onRecordSubmission={recordSubmission}
            onAssign={assign}
            onDelete={(bid) => setConfirmation({ bid, kind: "delete" })}
            onTodoCounts={todoCounts}
          />
        ) : selectedId && dismissedId !== selectedId && selectionError ? (
          <Alert>
            <AlertDescription>
              This bid could not be opened.
              <Button
                size="sm"
                className="ml-2"
                onClick={() => setRefresh((value) => value + 1)}
              >
                Retry
              </Button>
              <Button size="sm" variant="ghost" onClick={closeBid}>
                Close
              </Button>
            </AlertDescription>
          </Alert>
        ) : selectedId && dismissedId !== selectedId ? (
          <BidPanelLoading />
        ) : null}
        {addingTodo ? (
          <NewTodoDialog
            onClose={() => setAddingTodo(false)}
            onDone={() => {
              toast.success("To-do added")
              listStale.current = true
              void myTodos.reload()
            }}
          />
        ) : null}
        <Dialog
          open={Boolean(confirmation)}
          onOpenChange={(open) => {
            if (!open && !confirmationPending) setConfirmation(null)
          }}
        >
          <DialogContent
            showCloseButton={!confirmationPending}
            onEscapeKeyDown={(event) => {
              if (confirmationPending) event.preventDefault()
            }}
            onInteractOutside={(event) => {
              if (confirmationPending) event.preventDefault()
            }}
            className="[&_button:not(:disabled)]:cursor-pointer [&_button:disabled]:cursor-not-allowed"
          >
            <DialogHeader>
              <DialogTitle>
                {confirmation?.kind === "submit"
                  ? "Already submitted this bid?"
                  : confirmation?.kind === "backward"
                    ? "Move this bid back?"
                    : confirmation?.kind === "delete"
                      ? "Permanently delete this bid?"
                      : confirmation?.outcome
                        ? `Record ${OUTCOME_LABELS[confirmation.outcome].toLowerCase()}?`
                        : "Reopen this bid?"}
              </DialogTitle>
              <DialogDescription>
                {confirmation?.kind === "submit"
                  ? "Record the submission you made outside OpenBids. OpenBids does not submit your tender."
                  : confirmation?.kind === "backward"
                    ? "The current submission date and reference will be cleared. Your preparation stays available."
                    : confirmation?.kind === "delete"
                      ? "This permanently deletes the saved bid and all its preparation data. This cannot be undone."
                      : "Your tender details and preparation will be kept."}
              </DialogDescription>
            </DialogHeader>
            {confirmation?.kind === "submit" ? (
              <div className="space-y-3">
                <Label htmlFor="submitted-at">
                  Actual submission time (SAST)
                </Label>
                <DateTimeInput id="submitted-at" max={sastInput().slice(0, 10)} value={submitted} onValueChange={setSubmitted} />
                <Label htmlFor="submission-reference">
                  Reference or link (optional)
                </Label>
                <Input
                  id="submission-reference"
                  maxLength={500}
                  value={reference}
                  onChange={(event) => setReference(event.target.value)}
                />
                {confirmation.bid.todo_open > 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Some to-dos are not done. You can still record a
                    submission if preparation happened elsewhere.
                  </p>
                ) : null}
              </div>
            ) : null}
            {confirmation?.kind === "outcome" ? (
              <OutcomeQuoteField
                bidId={confirmation.bid.id}
                outcome={confirmation.outcome ?? null}
                checked={followQuote}
                disabled={confirmationPending}
                onCheckedChange={setFollowQuote}
                onOffer={setQuoteOffer}
              />
            ) : null}
            <DialogFooter>
              <Button
                variant="outline"
                disabled={confirmationPending}
                onClick={() => setConfirmation(null)}
              >
                Cancel
              </Button>
              <Button
                variant={
                  confirmation?.kind === "delete" ? "destructive" : "default"
                }
                disabled={
                  Boolean(confirmation && pending.has(confirmation.bid.id)) ||
                  (confirmation?.kind === "submit" && !submitted)
                }
                onClick={() => void confirm()}
              >
                {confirmation?.kind === "submit"
                  ? "Mark submitted"
                  : confirmation?.kind === "delete"
                    ? "Delete permanently"
                    : "Confirm"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        </PageBody>
      </main>
      </BidQuotesProvider>
      </WorkspaceBoard>
    </TooltipProvider>
  )
}
