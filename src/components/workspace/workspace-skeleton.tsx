import { PageBody, PAGE_CONTAINER } from "@/components/page-header"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

export function WorkspaceRowsSkeleton() {
  return (
    <div className="divide-y border-y md:rounded-lg md:border" aria-label="Loading bids" aria-busy="true">
      <span className="sr-only" role="status">Loading bids…</span>
      {[1, 2, 3].map(value => (
        <div key={value} className="space-y-3 px-3 py-4" aria-hidden="true">
          <Skeleton className="h-4 w-3/4 md:w-2/5" />
          <Skeleton className="h-3 w-1/2 md:w-1/4" />
          <div className="space-y-3 md:hidden">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-9 w-28" />
          </div>
        </div>
      ))}
    </div>
  )
}
/** Laid out like the loaded Bids page: header with its button, line tabs, toolbar, stage chips, rows. */
export function WorkspaceSkeleton() {
  return (
    <main className="w-full min-w-0">
      <span className="sr-only" role="status">Loading bids…</span>
      <div className="border-b" aria-hidden="true">
        <div className={cn(PAGE_CONTAINER, "flex flex-col gap-3 py-6 sm:flex-row sm:items-start sm:justify-between sm:gap-6 md:py-8")}>
          <Skeleton className="h-8 w-28 md:h-9" />
          <Skeleton className="h-9 w-32 max-md:h-10" />
        </div>
      </div>
      <PageBody>
        <div className="flex gap-4 py-1.5" aria-hidden="true">
          <Skeleton className="h-5 w-12" />
          <Skeleton className="h-5 w-16" />
        </div>
        <div className="flex flex-wrap gap-3" aria-hidden="true">
          <Skeleton className="h-9 min-w-0 flex-1 max-md:h-10 sm:min-w-52 lg:max-w-72" />
          <Skeleton className="h-9 w-24 max-md:h-10 md:w-48" />
          <Skeleton className="h-7 w-32 max-md:hidden" />
        </div>
        <div className="flex flex-wrap gap-2" aria-hidden="true">
          {[1, 2, 3, 4, 5, 6].map(value => <Skeleton key={value} className="h-9 w-24 rounded-full max-md:h-10" />)}
        </div>
        <WorkspaceRowsSkeleton />
      </PageBody>
    </main>
  )
}
