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
// Mirrors the board: a stage header with its count, then card outlines with
// title, deadline and stage lines. Columns hold different numbers of cards so
// the placeholder reads as a board rather than a grid of blocks.
const BOARD_SKELETON_CARDS = [3, 2, 2, 1, 1]

export function WorkspaceBoardSkeleton() {
  return (
    <div className="min-w-0 space-y-3" aria-label="Loading board" aria-busy="true">
      <span className="sr-only" role="status">Loading board…</span>
      <Skeleton className="h-7 w-full md:hidden" aria-hidden="true" />
      <div className="flex min-w-0 gap-3 overflow-hidden pb-3" aria-hidden="true">
        {BOARD_SKELETON_CARDS.map((cards, column) => (
          <div
            key={column}
            className={cn(
              "w-full min-w-0 shrink-0 rounded-lg bg-muted/10 p-2 md:w-56 xl:flex-1",
              column > 0 && "hidden md:block"
            )}
          >
            <div className="mb-3 flex items-center justify-between gap-2 px-1 py-1.5">
              <Skeleton className="h-3.5 w-20" />
              <Skeleton className="h-3 w-4" />
            </div>
            <div className="min-h-32 space-y-2">
              {Array.from({ length: cards }, (_, card) => (
                <div key={card} className="space-y-3 rounded-lg border border-border/70 p-2.5">
                  <div className="space-y-1.5">
                    <Skeleton className="h-3.5 w-full" />
                    <Skeleton className={cn("h-3.5", card % 2 ? "w-1/2" : "w-3/4")} />
                  </div>
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-6 w-20" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
export function WorkspaceSkeleton() {
  return (
    <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6 md:px-6">
      <div className="flex flex-wrap gap-3" aria-hidden="true">
        <Skeleton className="h-10 w-full sm:h-8 sm:w-72" />
        <Skeleton className="h-10 w-36 sm:h-8" />
        <Skeleton className="h-10 w-40 sm:h-8" />
      </div>
      <WorkspaceRowsSkeleton />
    </main>
  )
}
