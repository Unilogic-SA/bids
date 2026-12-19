"use client"
import Link from "next/link"
import dynamic from "next/dynamic"
import { useEffect, useMemo, useRef, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import {
  IconPlus,
  IconSearch,
  IconRefresh
} from "@tabler/icons-react"
import { toast } from "sonner"
import { PageBody, PageHeader, PAGE_CONTAINER } from "@/components/page-header"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  Empty,
  EmptyHeader,
  EmptyTitle,
  EmptyDescription,
  EmptyContent
} from "@/components/ui/empty"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useAccount } from "@/components/account/account-provider"
import { useWorkspace } from "./workspace-provider"
import { GuestImportPrompt } from "./guest-import-prompt"
import { ProfilePrompt } from "./profile-prompt"
import { BidQuotesProvider } from "@/components/quotes/bid-quote-chip"
import { ThisWeek } from "@/components/calendar/this-week"
import { useBidPanel } from "./use-bid-panel"
import { useRoster } from "./use-roster"
import { WorkspaceList } from "./workspace-list"
import { WorkspaceSkeleton, WorkspaceRowsSkeleton } from "./workspace-skeleton"
import { WorkspaceFilterMenu } from "./workspace-filter-menu"
import { MyTodosView, useMyTodos } from "./my-todos"
import { useTableView, ViewMenu } from "./table-view"
import { WorkspaceBoard } from "./workspace-board"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DEFAULT_STATUSES, type StatusKind, type StatusList } from "@/lib/workspace/statuses"

import type { WorkspacePage } from "@/lib/workspace/types"
import {
  clearWorkspaceFilters,
  workspacePagination,
  workspaceListQuery,
  workspaceStateQuery
} from "@/lib/workspace/client-state"
import { parseWorkspaceFilters } from "@/lib/workspace/validation"
import { fetchAgain } from "@/lib/read-again"
import { sastToday } from "@/lib/workspace/todo-dates"
const NewTodoDialog = dynamic(() => import("./new-todo-dialog").then((module) => module.NewTodoDialog), { ssr: false })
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
  // Counts changes made to a bid here, so This week is read again without the list.
  const [changes, setChanges] = useState(0)
  const [view, setView] = useTableView<{ assignee: boolean }>("bids", { assignee: true })
  const [addingTodo, setAddingTodo] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const [searchDraft, setSearchDraft] = useState({
    query: filters.q,
    value: filters.q
  })
  const draftSearch =
    searchDraft.query === filters.q ? searchDraft.value : filters.q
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
  const bids = useBidPanel({
    selectedId: search.get("bid"),
    onSelect: (id) => {
      const params = new URLSearchParams(query)
      if (id) params.set("bid", id)
      else {
        params.delete("bid")
        setChanges((value) => value + 1)
      }
      router.replace(`/workspace?${params}`, { scroll: false })
    },
    statuses: page.statuses,
    now,
    refresh,
    onRefresh: () => setRefresh((value) => value + 1),
    onItems: (change) => {
      setChanges((value) => value + 1)
      setPage((previous) => {
        const items = previous.items.map(change)
        return items.some((item, index) => item !== previous.items[index]) ? { ...previous, items } : previous
      })
    }
  })
  const { pending, patch, stage, outcome, recordSubmission, assign, openBid, openBidById } = bids
  const roster = useRoster(refresh)
  const { members, me } = roster
  const tab = search.get("tab") === "todos" ? "todos" : "bids"
  // Ticking in My to-dos changes the bid list's counts; refresh it on the way back.
  const listStale = useRef(false)
  const myTodos = useMyTodos(
    workspace.companyId,
    identity,
    `${revision}:${refresh}:${tab}:${bids.open ? "open" : "closed"}`,
    () => {
      listStale.current = true
    }
  )
  const solo = myTodos.solo ?? members?.length === 1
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
  function statusesSaved(kind: StatusKind, list: StatusList) {
    setPage((previous) => ({ ...previous, statuses: { ...previous.statuses, [kind]: list } }))
    if (kind === "bid" && filters.stage !== "all" && !list.statuses.some((status) => status.id === filters.stage)) changeFilter("stage", "")
    // Bids and to-dos on a deleted status have moved.
    setRefresh((previous) => previous + 1)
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
  const items = page.items.map(bids.shown)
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
      <BidQuotesProvider refreshKey={`${identity}:${revision}:${refresh}:${bids.quoteRefresh}`}>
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
        {filters.state === "active" && !filtered ? (
          <ThisWeek
            today={sastToday(now)}
            refresh={refresh + changes}
            onOpen={(item) => item.bidId && openBidById(item.bidId, item.todo ? "todos" : undefined)}
          />
        ) : null}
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
        {bids.panel}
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
        </PageBody>
      </main>
      </BidQuotesProvider>
      </WorkspaceBoard>
    </TooltipProvider>
  )
}
