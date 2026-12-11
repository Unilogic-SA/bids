"use client"
import Link from "next/link"
import dynamic from "next/dynamic"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import {
  IconSearch,
  IconRefresh,
  IconAdjustmentsHorizontal
} from "@tabler/icons-react"
import { toast } from "sonner"
import { PageBody, PageHeader, PAGE_CONTAINER } from "@/components/page-header"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Checkbox } from "@/components/ui/checkbox"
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
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger
} from "@/components/ui/drawer"
import {
  Tooltip,
  TooltipProvider,
  TooltipContent,
  TooltipTrigger
} from "@/components/ui/tooltip"
import { useIsMobile } from "@/hooks/use-mobile"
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
import { WorkspaceStageChips } from "./workspace-stage-chips"
import { MyTodosView, useMyTodos } from "./my-todos"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { MY_TODOS_LIMIT } from "@/lib/workspace/my-todos"

import {
  OUTCOME_LABELS,
  type BidStage,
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
const BidPanel = dynamic(
  () => import("./bid-panel").then((module) => module.BidPanel),
  { loading: () => <BidPanelLoading /> }
)
type Confirmation = {
  bid: WorkspaceEntry
  kind: "submit" | "backward" | "outcome" | "delete"
  stage?: BidStage
  outcome?: BidOutcome | null
}
const emptyPage: WorkspacePage = {
  items: [],
  total: 0,
  counts: { saved: 0, reviewing: 0, preparing: 0, ready: 0, submitted: 0 }
}
export function WorkspaceClient() {
  const mobile = useIsMobile()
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
  const [optimistic, setOptimistic] = useState<Record<string, BidStage>>({})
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
        const response = await fetch(`/api/workspace?${params}`, {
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
  // People who can be given a to-do, for the panel and the list's avatars.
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
      void loadWorkspaceMembers(company)
        .catch(() => null)
        .then((value) => {
          if (!live || request !== latest) return
          if (!value) return setTeamFailed(company)
          setTeamFailed(null)
          setTeam({
            company,
            members: value.members.map((member) => ({
              id: member.userId,
              name: member.displayName?.trim() || member.email || "Workspace member"
            }))
          })
        })
    }
    load()
    const visible = () => {
      if (document.visibilityState === "visible" && navigator.onLine) load()
    }
    document.addEventListener("visibilitychange", visible)
    window.addEventListener("online", visible)
    window.addEventListener("focus", visible)
    return () => {
      live = false
      document.removeEventListener("visibilitychange", visible)
      window.removeEventListener("online", visible)
      window.removeEventListener("focus", visible)
    }
  }, [identity, workspace.companyId, revision, refresh, teamAttempt])
  const retryMembers = useCallback(() => setTeamAttempt((value) => value + 1), [])
  const members = team && team.company === workspace.companyId ? team.members : null
  const membersFailed = !members && teamFailed !== null && teamFailed === workspace.companyId
  const selectedId = search.get("bid")
  const tab = search.get("tab") === "todos" ? "todos" : "bids"
  const [filtersOpen, setFiltersOpen] = useState(false)
  const filterCount =
    (filters.week ? 1 : 0) + (filters.state !== "active" ? 1 : 0)
  // Ticking in My to-dos changes the bid list's counts; refresh it on the way back.
  const listStale = useRef(false)
  const panelOpen = Boolean(selectedId && dismissedId !== selectedId)
  const myTodos = useMyTodos(
    workspace.companyId,
    identity,
    `${revision}:${refresh}:${panelOpen ? "open" : "closed"}`
  )
  const myCount = myTodos.data?.items.length ?? null
  const solo = myTodos.data?.solo ?? members?.length === 1
  if (dismissedId && selectedId !== dismissedId) setDismissedId(null)
  useEffect(() => {
    if (!identity || !selectedId || dismissedId === selectedId) return
    const request = ++selectedRequest.current
    const controller = new AbortController()
    const current = accountGuard()
    const load = async () => {
      setSelectionError(false)
      try {
        const response = await fetch(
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
    if (changes.stage && changes.stage !== "submitted")
      setOptimistic((previous) => ({ ...previous, [bid.id]: changes.stage! }))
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
        toast.success(workspaceMutationMessage(changes), {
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
  function stage(bid: WorkspaceEntry, next: BidStage) {
    if (next === "submitted") {
      setSubmitted(sastInput())
      setReference("")
      setConfirmation({ bid, kind: "submit" })
      return
    }
    if (bid.stage === "submitted") {
      setConfirmation({ bid, kind: "backward", stage: next })
      return
    }
    void patch(bid, { stage: next })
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
              submitted_at: fromSastInput(submitted),
              submission_reference: reference || null
            }
          : kind === "backward"
            ? { stage: confirmation.stage }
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
  const items = page.items.map((bid) =>
    optimistic[bid.id] ? { ...bid, stage: optimistic[bid.id] } : bid
  )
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
            <EmptyTitle className="text-2xl font-semibold">Your bid workspace</EmptyTitle>
            <EmptyDescription className="text-sm leading-6">
              Sign in to save tenders, prepare responses and track your bids
              across devices.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent className="flex-row flex-wrap items-start">
            <Button asChild>
              <Link href="/sign-in?next=%2Fworkspace">Sign in</Link>
            </Button>
            <Button asChild>
              <Link href="/">Discover tenders</Link>
            </Button>
          </EmptyContent>
        </Empty>
      </main>
    )
  return (
    <TooltipProvider delayDuration={250}>
      <BidQuotesProvider refreshKey={`${identity}:${revision}:${refresh}:${quoteRefresh}`}>
      <main inert={workspace.switching} className="w-full min-w-0 [&_button:not([data-workspace-control]):not([data-workspace-open]):not(:disabled)]:cursor-pointer [&_button:disabled]:cursor-not-allowed">
        <PageHeader title={tab === "todos" ? (solo ? "To-dos" : "My to-dos") : "Bids"} />
        <PageBody>
        <GuestImportPrompt />
        <ProfilePrompt />
        <Tabs value={tab} onValueChange={changeTab}>
          <TabsList aria-label="Bids or to-dos" className="w-full sm:w-auto group-data-horizontal/tabs:h-11 sm:group-data-horizontal/tabs:h-8">
            <TabsTrigger value="bids" className="flex-1 sm:flex-none">
              Bids
            </TabsTrigger>
            <TabsTrigger value="todos" className="flex-1 gap-1.5 sm:flex-none">
              {solo ? "To-dos" : "My to-dos"}
              {myCount ? (
                <Badge variant="secondary" className="h-5 min-w-5 px-1.5 tabular-nums">
                  {myCount >= MY_TODOS_LIMIT ? `${MY_TODOS_LIMIT}+` : myCount}
                </Badge>
              ) : null}
            </TabsTrigger>
          </TabsList>
        </Tabs>
        {tab === "todos" && workspace.companyId ? (
          <MyTodosView
            companyId={workspace.companyId}
            todos={myTodos}
            members={members}
            now={now}
            onOpenBid={openBidById}
            onChanged={() => {
              listStale.current = true
            }}
          />
        ) : (
        <>
        <form
          className="flex flex-wrap items-center gap-x-3 gap-y-3"
          onSubmit={(event) => {
            event.preventDefault()
            changeFilter("q", draftSearch)
          }}
        >
          <div className="relative min-w-0 flex-1 sm:min-w-52 lg:max-w-72">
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
          {mobile ? (
            <Drawer open={filtersOpen} onOpenChange={setFiltersOpen}>
              <DrawerTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  className="shrink-0 gap-1.5"
                  aria-label={
                    filterCount ? `Filters, ${filterCount} on` : "Filters"
                  }
                >
                  <IconAdjustmentsHorizontal />
                  Filters
                  {filterCount ? (
                    <Badge
                      variant="secondary"
                      className="h-5 min-w-5 px-1.5 tabular-nums"
                    >
                      {filterCount}
                    </Badge>
                  ) : null}
                </Button>
              </DrawerTrigger>
              <DrawerContent>
                <DrawerHeader className="text-left">
                  <DrawerTitle>Filters</DrawerTitle>
                  <DrawerDescription>Choose which bids to show.</DrawerDescription>
                </DrawerHeader>
                <div className="space-y-3 px-4">
                  <ToggleGroup
                    type="single"
                    variant="outline"
                    spacing={0}
                    value={filters.state}
                    onValueChange={changeState}
                    aria-label="Show bids"
                    className="w-full sm:w-auto"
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
                        className="flex-1 px-3 sm:flex-none"
                      >
                        {label}
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                  <div className="flex min-h-11 items-center gap-2 sm:min-h-8 sm:px-1">
                    <Checkbox
                      id="workspace-week"
                      checked={filters.week}
                      onCheckedChange={(checked) =>
                        changeFilter("week", checked ? "1" : "")
                      }
                    />
                    <Label htmlFor="workspace-week" className="text-xs">
                      Closing this week
                    </Label>
                  </div>
                </div>
                <DrawerFooter>
                  <DrawerClose asChild>
                    <Button>Show bids</Button>
                  </DrawerClose>
                  {filters.q || filters.stage !== "all" || filters.week ? (
                    <Button
                      variant="outline"
                      onClick={() => {
                        clearFilters()
                        setFiltersOpen(false)
                      }}
                    >
                      Clear filters
                    </Button>
                  ) : null}
                  <Button
                    variant="ghost"
                    disabled={loading}
                    onClick={() => {
                      setRefresh((value) => value + 1)
                      setFiltersOpen(false)
                    }}
                  >
                    <IconRefresh />
                    Refresh bids
                  </Button>
                  <Button asChild variant="ghost">
                    <Link href="/">Browse tenders</Link>
                  </Button>
                </DrawerFooter>
              </DrawerContent>
            </Drawer>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <ToggleGroup
                  type="single"
                  variant="outline"
                  spacing={0}
                  value={filters.state}
                  onValueChange={changeState}
                  aria-label="Show bids"
                  className="w-full sm:w-auto"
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
                      className="flex-1 px-3 sm:flex-none"
                    >
                      {label}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
                <div className="flex min-h-11 items-center gap-2 sm:min-h-8 sm:px-1">
                  <Checkbox
                    id="workspace-week"
                    checked={filters.week}
                    onCheckedChange={(checked) =>
                      changeFilter("week", checked ? "1" : "")
                    }
                  />
                  <Label htmlFor="workspace-week" className="text-xs">
                    Closing this week
                  </Label>
                </div>
                {filters.q || filters.stage !== "all" || filters.week ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={clearFilters}
                  >
                    Clear filters
                  </Button>
                ) : null}
              </div>
              <div className="ml-auto flex items-center gap-2">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      aria-label="Refresh workspace"
                      disabled={loading}
                      onClick={() => setRefresh((value) => value + 1)}
                    >
                      <IconRefresh
                        className={loading ? "animate-spin" : undefined}
                      />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent sideOffset={6} className="pointer-events-none">
                    Refresh workspace
                  </TooltipContent>
                </Tooltip>
                <Button asChild size="sm">
                  <Link href="/">Browse tenders</Link>
                </Button>
              </div>
            </>
          )}
        </form>
        <WorkspaceStageChips
          stage={filters.stage}
          counts={page.counts}
          loading={loadedQuery !== listQuery && !error}
          onSelect={(value) =>
            changeFilter("stage", value === "all" ? "" : value)
          }
        />
        {error ? (
          <Alert>
            <AlertDescription>
              Your workspace could not be loaded. Your saved work is kept.
              <Button
                size="sm"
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
                {filters.q || filters.stage !== "all" || filters.week
                  ? "No matching bids"
                  : filters.state === "active"
                    ? "Save a tender to get started"
                    : filters.state === "completed"
                      ? "No done bids yet"
                      : "No archived bids"}
              </EmptyTitle>
              {filters.q ||
              filters.stage !== "all" ||
              filters.week ||
              filters.state === "active" ? (
                <EmptyDescription>
                  {filters.q || filters.stage !== "all" || filters.week
                    ? "Adjust your search or clear the filters."
                    : "Save a tender to prepare your response here."}
                </EmptyDescription>
              ) : null}
            </EmptyHeader>
            {filters.q || filters.stage !== "all" || filters.week ? (
              <Button size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : filters.state === "active" ? (
              <Button asChild size="sm">
                <Link href="/">Discover tenders</Link>
              </Button>
            ) : null}
          </Empty>
        ) : (
          <WorkspaceList
            key={`${identity}:${listQuery}`}
            selectionDisabled={loading || error}
            onBulkComplete={() => setRefresh((value) => value + 1)}
            items={items}
            pending={pending}
            now={now}
            onOpen={openBid}
            onStage={stage}
            onOutcome={outcome}
            onArchive={(bid) => void patch(bid, { archive: true })}
            members={members}
          />
        )}
        {loadedQuery === listQuery && !error ? (
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              {pagination.start}–{pagination.end} of {page.total} bid
              {page.total === 1 ? "" : "s"}
              {loading ? " · Updating…" : ""}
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
            bid={selected}
            opener={opener}
            pending={pending.has(selected.id)}
            now={now}
            onClose={closeBid}
            onPatch={patch}
            onStage={stage}
            onOutcome={outcome}
            onDelete={(bid) => setConfirmation({ bid, kind: "delete" })}
            onTodoCounts={todoCounts}
            members={members}
            membersFailed={membersFailed}
            onRetryMembers={retryMembers}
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
                <Input
                  id="submitted-at"
                  type="datetime-local"
                  value={submitted}
                  onChange={(event) => setSubmitted(event.target.value)}
                />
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
    </TooltipProvider>
  )
}
