"use client"
import dynamic from "next/dynamic"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useEffect, useMemo, useState, type ReactNode } from "react"
import { useAccount } from "@/components/account/account-provider"
import { EventCalendarToolbar } from "@/components/event-calendar-toolbar"
import { PageBody, PageHeader } from "@/components/page-header"
import { BidQuotesProvider } from "@/components/quotes/bid-quote-chip"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Toggle } from "@/components/ui/toggle"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useTableView } from "@/components/workspace/table-view"
import { useBidPanel } from "@/components/workspace/use-bid-panel"
import { useRoster } from "@/components/workspace/use-roster"
import { WorkspaceBoard } from "@/components/workspace/workspace-board"
import { useWorkspace } from "@/components/workspace/workspace-provider"
import { useIsMobile } from "@/hooks/use-mobile"
import { filterItems, type CalendarItem } from "@/lib/calendar/items"
import { CALENDAR_VIEWS, monthStart, stepDay, VIEW_LABELS, viewRange, viewTitle, type CalendarView } from "@/lib/calendar/range"
import { sastToday } from "@/lib/workspace/todo-dates"
import { DEFAULT_STATUSES } from "@/lib/workspace/statuses"
import { CalendarAgenda } from "./calendar-agenda"
import { CalendarSkeleton, CalendarViewSkeleton } from "./calendar-skeleton"
import { useCalendar } from "./use-calendar"

const CalendarGrid = dynamic(() => import("./calendar-grid"), { ssr: false, loading: () => <CalendarViewSkeleton /> })
const VIEWS = CALENDAR_VIEWS.map((id) => ({ id, label: VIEW_LABELS[id] }))
const isDay = (value: string | null): value is string => Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)))

/** Changes the address without asking the server for anything; `useSearchParams` follows. */
function setParam(name: string, value: string | null) {
  const params = new URLSearchParams(window.location.search)
  if (value) params.set(name, value)
  else params.delete(name)
  const query = params.toString()
  window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname)
}

export function CalendarClient() {
  const { account, refreshAccount } = useAccount()
  if (account.status === "loading") return <CalendarSkeleton />
  if (account.status === "unavailable")
    return (
      <Page>
        <Alert>
          <AlertDescription>
            {account.message}
            <Button className="ml-3" size="sm" onClick={() => refreshAccount()}>
              Retry account
            </Button>
          </AlertDescription>
        </Alert>
      </Page>
    )
  if (account.status === "signed-out")
    return (
      <Page>
        <Notice title="See your closing dates in one place" description="Create a free account and every tender you save shows here with its closing and briefing dates.">
          <Button asChild>
            <Link href="/sign-up?next=%2Fworkspace%2Fcalendar">Create account</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/sign-in?next=%2Fworkspace%2Fcalendar">Sign in</Link>
          </Button>
        </Notice>
      </Page>
    )
  return <SignedInCalendar />
}

const Page = ({ children }: { children: ReactNode }) => (
  <main className="w-full min-w-0">
    <PageHeader title="Calendar" />
    <PageBody>{children}</PageBody>
  </main>
)

const Notice = ({ title, description, children }: { title: string; description?: string; children: ReactNode }) => (
  <Empty className="items-start justify-start gap-3 px-0 py-4 text-left">
    <EmptyHeader className="max-w-md items-start">
      <EmptyTitle>{title}</EmptyTitle>
      {description ? <EmptyDescription>{description}</EmptyDescription> : null}
    </EmptyHeader>
    <EmptyContent className="flex-row flex-wrap items-start">{children}</EmptyContent>
  </Empty>
)

function SignedInCalendar() {
  const workspace = useWorkspace()
  const search = useSearchParams()
  const isMobile = useIsMobile()
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const clock = setInterval(() => setNow(Date.now()), 60000)
    return () => clearInterval(clock)
  }, [])
  // A phone and a computer each keep their own choice, since they suit different views.
  const [choice, setChoice] = useTableView<{ desktop: string; phone: string; mine: boolean; done: boolean }>("calendar", { desktop: "month", phone: "agenda", mine: false, done: false })
  const device = isMobile ? "phone" : "desktop"
  const view = CALENDAR_VIEWS.find((id) => id === choice[device]) ?? (isMobile ? "agenda" : "month")
  const today = sastToday(now)
  const asked = search.get("date")
  const day = isDay(asked) ? asked : today
  const goTo = (next: string) => setParam("date", next === today ? null : next)
  function changeView(next: CalendarView) {
    // The agenda starts today when today is in the month being left.
    if (next === "agenda") goTo(monthStart(day) === monthStart(today) ? today : monthStart(day))
    setChoice({ [device]: next })
  }

  // One counter reads the open bid again with the calendar; the other only the calendar.
  const [refresh, setRefresh] = useState(0)
  const [changes, setChanges] = useState(0)
  const selectedId = search.get("bid")
  const calendar = useCalendar(viewRange(view, day), refresh + changes)
  const { data } = calendar
  const statuses = data?.statuses ?? DEFAULT_STATUSES
  const bids = useBidPanel({
    selectedId,
    onSelect: (id) => {
      setParam("bid", id)
      if (!id) setChanges((value) => value + 1)
    },
    statuses,
    now,
    refresh,
    onRefresh: () => setRefresh((value) => value + 1),
    onItems: () => setChanges((value) => value + 1)
  })
  const roster = useRoster(refresh)
  // Someone working alone has nobody to tell apart from, so "mine" is everything.
  const team = (roster.members?.length ?? 0) > 1
  const mine = team && choice.mine ? roster.me : null
  const items = useMemo(() => (data ? filterItems(data.items, { mine, done: choice.done }) : []), [data, mine, choice.done])
  const open = (item: CalendarItem) => bids.openBidById(item.bidId, item.todo ? "todos" : undefined)
  const finish = (item: CalendarItem, done: boolean) => void calendar.setDone(item, done)

  return (
    <TooltipProvider delayDuration={250}>
      <WorkspaceBoard statuses={statuses} roster={roster} onStatuses={() => setRefresh((value) => value + 1)}>
        <BidQuotesProvider refreshKey={`${workspace.identity}:${workspace.revision}:${refresh}:${bids.quoteRefresh}`}>
          <main inert={workspace.switching} className="w-full min-w-0">
            <PageHeader title="Calendar" />
            <PageBody>
              {data && !data.hasBids ? (
                <Notice title="Save a tender and its closing date shows here">
                  <Button asChild>
                    <Link href="/">Discover tenders</Link>
                  </Button>
                </Notice>
              ) : (
                <>
                  <EventCalendarToolbar
                    title={viewTitle(view, day)}
                    view={view}
                    views={VIEWS}
                    onView={changeView}
                    onToday={() => goTo(today)}
                    onStep={(step) => goTo(stepDay(view, day, step))}
                  >
                    <div className="flex items-center gap-2 md:ml-auto">
                      {team ? (
                        <ToggleGroup
                          type="single"
                          spacing={0}
                          value={choice.mine ? "mine" : "everyone"}
                          onValueChange={(value) => {
                            if (value) setChoice({ mine: value === "mine" })
                          }}
                          aria-label="Whose dates to show"
                          className="h-8 rounded-lg bg-muted p-[3px]"
                        >
                          {(["everyone", "mine"] as const).map((value) => (
                            <ToggleGroupItem
                              key={value}
                              value={value}
                              className="h-full rounded-md! px-2.5 text-muted-foreground hover:bg-transparent hover:text-foreground data-[state=on]:bg-card data-[state=on]:text-foreground data-[state=on]:shadow-2xs"
                            >
                              {value === "mine" ? "Mine" : "Everyone"}
                            </ToggleGroupItem>
                          ))}
                        </ToggleGroup>
                      ) : null}
                      <Toggle variant="outline" pressed={choice.done} onPressedChange={(done) => setChoice({ done })}>
                        Show done
                      </Toggle>
                    </div>
                  </EventCalendarToolbar>
                  {calendar.failed ? (
                    <Alert>
                      <AlertDescription>
                        {data ? "Your calendar may be out of date." : "Your calendar could not be loaded."}
                        <Button size="sm" variant="outline" className="ml-2" onClick={calendar.retry}>
                          Retry
                        </Button>
                      </AlertDescription>
                    </Alert>
                  ) : null}
                  {!data ? (
                    calendar.failed ? null : <CalendarViewSkeleton agenda={view === "agenda"} />
                  ) : view === "agenda" ? (
                    <CalendarAgenda from={day} today={today} items={items} onOpen={open} onDone={finish} />
                  ) : (
                    <CalendarGrid day={day} today={today} items={items} onOpen={open} onDone={finish} />
                  )}
                </>
              )}
              {bids.panel}
            </PageBody>
          </main>
        </BidQuotesProvider>
      </WorkspaceBoard>
    </TooltipProvider>
  )
}
