import { PageBody, PAGE_CONTAINER } from "@/components/page-header"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { ADMIN_LIST } from "./parts"

/** Any admin page while it loads: its title, then a list on the same edges. */
export function AdminSkeleton() {
  return (
    <div aria-busy="true">
      <span className="sr-only" role="status">
        Loading…
      </span>
      <div aria-hidden="true">
        <div className={cn(PAGE_CONTAINER, "flex flex-col gap-2 pt-6 pb-2 md:pt-8")}>
          <Skeleton className="h-7 w-40 md:h-8" />
          <Skeleton className="h-4 w-full max-w-sm" />
        </div>
        <PageBody className="flex flex-col gap-5 space-y-0">
          <Skeleton className="h-9 w-full max-w-md pointer-coarse:h-10" />
          <div className={ADMIN_LIST}>
            {[0, 1, 2, 3, 4, 5].map((row) => (
              <div key={row} className="flex items-center gap-3 px-4 py-3.5">
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <Skeleton className="h-4 w-2/5" />
                  <Skeleton className="h-3 w-3/5" />
                </div>
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
            ))}
          </div>
        </PageBody>
      </div>
    </div>
  )
}
