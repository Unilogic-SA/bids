import { cn } from "@/lib/utils"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { LISTING_PAGE_SIZE } from "@/lib/tenders/navigation"
import { PAGE_CONTAINER, PAGE_MAIN } from "@/components/page-header"

export function DiscoverResultsSkeleton() {
  return (
    <div className="flex min-w-0 flex-col gap-4" aria-busy="true" aria-label="Loading tenders">
      <span className="sr-only" role="status">Loading tender results…</span>
      <Skeleton className="h-5 w-40" />
      <div className="flex flex-col divide-y overflow-hidden rounded-xl bg-card ring-1 ring-border" aria-hidden="true">
        {Array.from({ length: LISTING_PAGE_SIZE }, (_, index) => (
          <div key={index} className="grid gap-x-6 gap-y-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_9.5rem]">
            <div className="flex flex-col gap-2">
              <Skeleton className="h-3 w-2/5" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-3 w-1/3" />
            </div>
            <div className="flex flex-col gap-1.5 sm:items-end">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-3 w-20" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function DiscoverSkeleton() {
  return (
    <main className={cn(PAGE_CONTAINER, PAGE_MAIN, "grid gap-4 lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start lg:gap-8")}>
      <Skeleton className="h-(--control) w-full lg:hidden" />
      <Card size="sm" className="hidden lg:block" aria-hidden="true">
        <CardContent className="flex flex-col gap-5">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="flex flex-col gap-2">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-(--control) w-full" />
            </div>
          ))}
          <Skeleton className="h-(--control) w-full" />
        </CardContent>
      </Card>
      <DiscoverResultsSkeleton />
    </main>
  )
}
