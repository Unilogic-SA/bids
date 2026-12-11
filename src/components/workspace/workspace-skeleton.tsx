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
          <div className="flex gap-4 md:hidden">
            <Skeleton className="h-8 w-28" />
            <Skeleton className="h-8 w-28" />
          </div>
        </div>
      ))}
    </div>
  )
}
export function WorkspaceSkeleton() {
  return (
    <main className="w-full min-w-0">
      <div className="border-b" aria-hidden="true">
        <div className={cn(PAGE_CONTAINER, "py-6 md:py-8")}>
          <Skeleton className="h-8 w-28 md:h-9" />
        </div>
      </div>
      <PageBody>
      <div className="flex flex-wrap gap-3" aria-hidden="true">
        <Skeleton className="h-10 w-full sm:h-8 sm:w-72" />
        <Skeleton className="h-10 w-36 sm:h-8" />
        <Skeleton className="h-10 w-40 sm:h-8" />
      </div>
      <div className="flex gap-2 overflow-hidden" aria-hidden="true">
        {[1, 2, 3, 4, 5, 6].map(value => <Skeleton key={value} className="h-9 w-24 shrink-0 rounded-full sm:h-8" />)}
      </div>
      <WorkspaceRowsSkeleton />
      </PageBody>
    </main>
  )
}
