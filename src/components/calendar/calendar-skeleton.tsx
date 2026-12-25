import { PageBody, PageHeader } from "@/components/page-header"
import { Skeleton } from "@/components/ui/skeleton"

/** The month beside its list where both fit, and above it where they don't. */
export const CALENDAR_LAYOUT = "grid grid-cols-1 items-start gap-4 lg:gap-6 @4xl:grid-cols-[minmax(0,1fr)_21rem]"

export const CalendarListSkeleton = () => (
  <div aria-busy="true" className="space-y-5 rounded-xl bg-card px-4 py-4 ring-1 ring-border">
    <span className="sr-only" role="status">Loading what is due…</span>
    {[0, 1, 2].map((row) => (
      <div key={row} aria-hidden="true" className="space-y-2.5">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-3 w-1/2" />
      </div>
    ))}
  </div>
)

/** Laid out like the loaded page. The server doesn't know the day, so it names no month. */
export function CalendarSkeleton() {
  return (
    <main className="w-full min-w-0">
      <PageHeader
        title={
          <>
            <span className="sr-only">Calendar</span>
            <Skeleton aria-hidden="true" className="h-7 w-40 md:h-8" />
          </>
        }
      />
      <PageBody className="@container pt-2">
        <div className={CALENDAR_LAYOUT}>
          <Skeleton aria-hidden="true" className="h-70 w-full rounded-xl @xl:h-[42rem]" />
          <CalendarListSkeleton />
        </div>
      </PageBody>
    </main>
  )
}
