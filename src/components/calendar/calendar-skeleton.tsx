import { PageBody, PageHeader } from "@/components/page-header"
import { Skeleton } from "@/components/ui/skeleton"

export function CalendarViewSkeleton({ agenda = false }: { agenda?: boolean }) {
  return (
    <div aria-busy="true" aria-label="Loading calendar" className={agenda ? "divide-y rounded-xl bg-card ring-1 ring-border" : undefined}>
      <span className="sr-only" role="status">Loading calendar…</span>
      {agenda ? (
        [0, 1, 2, 3].map((row) => (
          <div key={row} aria-hidden="true" className="space-y-3 px-4 py-4">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        ))
      ) : (
        <Skeleton aria-hidden="true" className="h-[28rem] w-full rounded-xl md:h-[40rem]" />
      )}
    </div>
  )
}

/** Laid out like the loaded page, for both sizes, since the server can't tell which it is. */
export function CalendarSkeleton() {
  return (
    <main className="w-full min-w-0">
      <PageHeader title="Calendar" />
      <PageBody>
        <div aria-hidden="true" className="flex items-center gap-3">
          <Skeleton className="h-8 w-16" />
          <Skeleton className="h-8 w-16" />
          <Skeleton className="h-8 w-36" />
        </div>
        <div className="max-md:hidden"><CalendarViewSkeleton /></div>
        <div className="md:hidden"><CalendarViewSkeleton agenda /></div>
      </PageBody>
    </main>
  )
}
