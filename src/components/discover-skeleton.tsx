import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { LISTING_PAGE_SIZE } from "@/lib/tenders/navigation"

export function DiscoverResultsSkeleton() {
  return (
    <div className="flex min-w-0 flex-col gap-4" aria-busy="true" aria-label="Loading tenders">
      <span className="sr-only" role="status">Loading tender results…</span>
      <Skeleton className="h-5 w-40" />
      <div className="flex flex-col divide-y overflow-hidden rounded-lg border bg-card" aria-hidden="true">
        {Array.from({ length: LISTING_PAGE_SIZE }, (_, index) => (
          <div key={index} className="grid gap-x-8 gap-y-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_9.5rem] sm:px-5">
            <div className="flex flex-col gap-2.5">
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-5 w-full" />
              <Skeleton className="h-3.5 w-1/2" />
            </div>
            <div className="flex flex-col gap-1.5 sm:items-end">
              <Skeleton className="h-4 w-24" />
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
    <main className="mx-auto grid w-full max-w-7xl gap-4 px-4 py-5 md:px-6 lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start lg:gap-8 lg:py-6">
      <Skeleton className="h-8 w-full lg:hidden" />
      <Card size="sm" className="hidden lg:block" aria-hidden="true">
        <CardContent className="flex flex-col gap-5">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="flex flex-col gap-2">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-7 w-full" />
            </div>
          ))}
          <Skeleton className="h-7 w-full" />
        </CardContent>
      </Card>
      <DiscoverResultsSkeleton />
    </main>
  )
}
