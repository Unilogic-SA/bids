"use client"
import dynamic from "next/dynamic"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useEffect, useRef, useState, type ReactNode } from "react"
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react"
import { toast } from "sonner"
import { useAccount } from "@/components/account/account-provider"
import { PageBody, PageHeader } from "@/components/page-header"
import { BidQuotesProvider } from "@/components/quotes/bid-quote-chip"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useBidPanel } from "@/components/workspace/use-bid-panel"
import { useRoster } from "@/components/workspace/use-roster"
import { WorkspaceBoard } from "@/components/workspace/workspace-board"
import { useWorkspace } from "@/components/workspace/workspace-provider"
import type { CalendarItem } from "@/lib/calendar/items"
import { monthTitle, readRange, stepMonth } from "@/lib/calendar/range"
import { parseDay } from "@/lib/dates"
import { DEFAULT_STATUSES } from "@/lib/workspace/statuses"
import { sastToday } from "@/lib/workspace/todo-dates"
import { CalendarList } from "./calendar-list"
import { CalendarMonth } from "./calendar-month"
import { CALENDAR_LAYOUT, CalendarListSkeleton, CalendarSkeleton } from "./calendar-skeleton"
import { useCalendar } from "./use-calendar"

const NewTodoDialog = dynamic(() => import("@/components/workspace/new-todo-dialog").then((module) => module.NewTodoDialog), { ssr: false })
const isDay = (value: string | null): value is string => parseDay(value) !== null

/** Changes the address without asking the server for anything; `useSearchParams` follows. */
function setParam(name: string, value: string | null) {
  const params = new URLSearchParams(window.location.search)
  if (value) params.set(name, value)
  else params.delete(name)
  const query = params.toString()
  window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname)
}

const NONE: CalendarItem[] = []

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

/**
 * One month and, beside or under it, what is due from the chosen day on. The
 * chosen day is the page's only setting and lives in the address (`?date=`).
 */
function SignedInCalendar() {
  const workspace = useWorkspace()
  const search = useSearchParams()
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const clock = setInterval(() => setNow(Date.now()), 60000)
    return () => clearInterval(clock)
  }, [])
  const today = sastToday(now)
  const asked = search.get("date")
  const day = isDay(asked) ? asked : today
  const goTo = (next: string) => setParam("date", next === today ? null : next)

  // One counter reads the open bid again with the calendar; the other only the calendar.
  const [refresh, setRefresh] = useState(0)
  const [changes, setChanges] = useState(0)
  const selectedId = search.get("bid")
  const calendar = useCalendar(readRange(day, today), today, refresh + changes)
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
  const open = (item: CalendarItem) => bids.openBidById(item.bidId, item.todo ? "todos" : undefined)
  const [adding, setAdding] = useState(false)
  // Today goes away once it is pressed, so the keyboard moves on to the next button.
  const later = useRef<HTMLButtonElement>(null)

  return (
    <TooltipProvider delayDuration={250}>
      <WorkspaceBoard statuses={statuses} roster={roster} onStatuses={() => setRefresh((value) => value + 1)}>
        <BidQuotesProvider refreshKey={`${workspace.identity}:${workspace.revision}:${refresh}:${bids.quoteRefresh}`}>
          <main inert={workspace.switching} className="w-full min-w-0">
            <PageHeader
              title={
                <>
                  <span className="sr-only">Calendar, </span>
                  <span className="sm:inline-block sm:min-w-48">{monthTitle(day)}</span>
                </>
              }
              controls={
                <div className="flex items-center gap-1">
                  {day === today ? null : (
                    <Button
                      type="button"
                      variant="outline"
                      className="mr-1 sm:order-last sm:mr-0 sm:ml-2"
                      onClick={() => {
                        goTo(today)
                        later.current?.focus({ preventScroll: true })
                      }}
                    >
                      Today
                    </Button>
                  )}
                  <Button type="button" variant="ghost" size="icon-lg" aria-label="Previous month" onClick={() => goTo(stepMonth(day, -1, today))}>
                    <IconChevronLeft />
                  </Button>
                  <Button ref={later} type="button" variant="ghost" size="icon-lg" aria-label="Next month" onClick={() => goTo(stepMonth(day, 1, today))}>
                    <IconChevronRight />
                  </Button>
                </div>
              }
            />
            <PageBody className="@container space-y-4 pt-2">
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
              <div className={CALENDAR_LAYOUT}>
                <CalendarMonth day={day} today={today} items={data?.items ?? NONE} onDay={goTo} onOpen={open} />
                {data && !data.hasBids ? (
                  <Notice title="Nothing here yet" description="Save a tender and its closing and briefing dates show here.">
                    <Button asChild>
                      <Link href="/">Discover tenders</Link>
                    </Button>
                  </Notice>
                ) : data ? (
                  <CalendarList key={day} day={day} today={today} now={now} items={data.items} onOpen={open} onDone={(item, done) => void calendar.setDone(item, done)} onAdd={() => setAdding(true)} />
                ) : calendar.failed ? null : (
                  <CalendarListSkeleton />
                )}
              </div>
              {bids.panel}
              {adding ? (
                <NewTodoDialog
                  // A to-do can't be planned for a day that has passed.
                  due={day < today ? today : day}
                  onClose={() => setAdding(false)}
                  onDone={() => {
                    toast.success("To-do added")
                    setChanges((value) => value + 1)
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
