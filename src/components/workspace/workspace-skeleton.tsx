import { PageBody, PAGE_CONTAINER, PAGE_HEADER } from "@/components/page-header"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

export function WorkspaceRowsSkeleton({ label = "Loading bids" }: { label?: string }) {
  return (
    <div className="divide-y rounded-xl bg-card ring-1 ring-border" aria-label={label} aria-busy="true">
      <span className="sr-only" role="status">{label}…</span>
      {/* The column names; phones have none. */}
      <div className="flex h-10 items-center gap-4 px-3 max-md:hidden" aria-hidden="true">
        <Skeleton className="size-4" />
        <Skeleton className="h-4 w-20" />
      </div>
      {[1, 2, 3].map(value => (
        <div key={value} className="space-y-3 px-3 py-4" aria-hidden="true">
          <Skeleton className="h-4 w-3/4 md:w-2/5" />
          <Skeleton className="h-3 w-1/2 md:w-1/4" />
          <div className="space-y-3 md:hidden">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-(--control-sm) w-28" />
          </div>
        </div>
      ))}
    </div>
  )
}

/** The page title and its buttons, at the size they load in. */
export function PageHeaderSkeleton({ title, actions }: { title: string; actions: string[] }) {
  return (
    <div className={cn(PAGE_CONTAINER, PAGE_HEADER, "gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6")} aria-hidden="true">
      <Skeleton className={cn("h-7 md:h-8", title)} />
      <div className="flex gap-2">
        {actions.map((action) => <Skeleton key={action} className={cn("h-(--control-sm)", action)} />)}
      </div>
    </div>
  )
}

/** Laid out like the loaded Bids page: header with its button, line tabs, toolbar, rows. */
export function WorkspaceSkeleton() {
  return (
    <main className="w-full min-w-0">
      <span className="sr-only" role="status">Loading bids…</span>
      <PageHeaderSkeleton title="w-12" actions={["w-31"]} />
      <PageBody>
        <div className="flex gap-4 py-1.5" aria-hidden="true">
          <Skeleton className="h-5 w-10" />
          <Skeleton className="h-5 w-18" />
        </div>
        <div className="flex flex-wrap items-center gap-2" aria-hidden="true">
          <Skeleton className="h-(--control) w-full sm:w-80" />
          <Skeleton className="h-(--control) w-48" />
          <Skeleton className="h-(--control) w-19" />
          <Skeleton className="h-(--control) w-19 max-md:hidden" />
        </div>
        <WorkspaceRowsSkeleton />
      </PageBody>
    </main>
  )
}
