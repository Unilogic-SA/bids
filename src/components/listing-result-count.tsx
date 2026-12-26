import Link from "next/link"
import { IconX } from "@tabler/icons-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { ActiveListingFilter } from "@/lib/tenders/navigation"

type ListingResultCountProps = {
  activeFilters?: ActiveListingFilter[]
  clearHref?: string
  isFiltered: boolean
  /** Shows "All times SAST" at the end of the row. */
  timeZoneNote?: boolean
  totalCount: number
}

export function ListingResultCount({
  activeFilters = [],
  clearHref,
  isFiltered,
  timeZoneNote = false,
  totalCount,
}: ListingResultCountProps) {
  const count = totalCount.toLocaleString("en-ZA")
  const noun = totalCount === 1 ? "open tender" : "open tenders"

  return (
    <div className="flex min-h-(--control-xs) flex-wrap items-center gap-x-2 gap-y-1.5">
        <p className={cn("text-sm font-medium text-muted-foreground", activeFilters.length > 0 && "max-sm:basis-full")}>
          {totalCount === 0 ? (
            "No open tenders match"
          ) : (
            <>
              <span className="text-foreground">{count}</span> {noun}
              {isFiltered ? (totalCount === 1 ? " matches" : " match") : null}
            </>
          )}
        </p>
        {activeFilters.length > 0 ? (
          <ul aria-label="Active filters" className="contents">
            {activeFilters.map((filter) => (
              <li key={filter.key} className="flex min-w-0">
                <Badge
                  asChild
                  className="h-(--control-xs) max-w-60 gap-1 px-2.5 text-xs font-normal has-data-[icon=inline-end]:pr-1.5 [&>svg]:size-3! [&>svg]:text-muted-foreground"
                  variant="outline"
                >
                  <Link
                    aria-label={`Remove filter ${filter.label}`}
                    data-umami-event="tender_filter_remove"
                    data-umami-event-filter={filter.key}
                    href={filter.removeHref}
                    title={filter.label}
                  >
                    <span className="truncate">{filter.label}</span>
                    <IconX aria-hidden data-icon="inline-end" />
                  </Link>
                </Badge>
              </li>
            ))}
          </ul>
        ) : null}
        {activeFilters.length > 1 && clearHref ? (
          <Button
            asChild
            className="px-1 text-sm text-muted-foreground hover:text-foreground"
            size="xs"
            variant="link"
          >
            <Link
              data-umami-event="tender_filter_reset"
              data-umami-event-surface="result_chips"
              href={clearHref}
            >
              Clear filters
            </Link>
          </Button>
        ) : null}
        {timeZoneNote ? (
          <p className="ml-auto text-xs text-muted-foreground">All times SAST</p>
        ) : null}
    </div>
  )
}
