"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { IconX } from "@tabler/icons-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { ActiveListingFilter } from "@/lib/tenders/navigation"
import { cn } from "@/lib/utils"

type ListingResultCountProps = {
  activeFilters?: ActiveListingFilter[]
  clearHref?: string
  isFiltered: boolean
  totalCount: number
}

export function ListingResultCount({
  activeFilters = [],
  clearHref,
  isFiltered,
  totalCount,
}: ListingResultCountProps) {
  const [isScrolled, setIsScrolled] = useState(false)
  const initialScrollY = useRef(0)
  const label = isFiltered ? "Filtered open tenders" : "Open tenders"

  useEffect(() => {
    let frame = 0
    initialScrollY.current = window.scrollY

    const update = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        setIsScrolled(window.scrollY > initialScrollY.current + 12)
      })
    }

    update()
    window.addEventListener("scroll", update, { passive: true })

    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("scroll", update)
    }
  }, [])

  return (
    <div
      className={cn(
        "grid transition-[grid-template-rows,opacity,transform,margin] duration-200",
        isScrolled
          ? "-mb-4 -translate-y-1 grid-rows-[0fr] opacity-0"
          : "translate-y-0 grid-rows-[1fr] opacity-100"
      )}
    >
      <div className="flex min-h-0 flex-wrap items-center gap-x-2 gap-y-1.5 overflow-hidden">
        <p className="text-sm font-medium text-muted-foreground max-sm:basis-full">
          <span className="text-foreground">
            {totalCount.toLocaleString("en-ZA")}
          </span>{" "}
          {label}
        </p>
        {activeFilters.length > 0 ? (
          <ul aria-label="Active filters" className="contents">
            {activeFilters.map((filter) => (
              <li key={filter.key} className="flex min-w-0">
                <Badge
                  asChild
                  className="h-6 max-w-60 gap-1 px-2.5 text-xs font-normal has-data-[icon=inline-end]:pr-1.5 [&>svg]:size-3! [&>svg]:text-muted-foreground"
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
            className="h-6 px-1 text-xs text-muted-foreground hover:text-foreground"
            size="sm"
            variant="link"
          >
            <Link
              data-umami-event="tender_filter_reset"
              data-umami-event-surface="result_chips"
              href={clearHref}
            >
              Clear all
            </Link>
          </Button>
        ) : null}
      </div>
    </div>
  )
}
