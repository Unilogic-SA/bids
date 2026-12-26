"use client"
import { useRef, useState } from "react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { FilterButton } from "@/components/workspace/table-view"
import { QUOTE_LIST_FILTERS, type QuoteCounts } from "@/lib/quotes/types"
import { QuoteStatusLabel } from "./quote-status"

/**
 * The status filter on the Quotes toolbar, with how many quotes each status
 * has, as on Bids. The counts load when the menu opens; until then, or if they
 * cannot load, the menu works without them.
 */
export function QuotesFilterMenu({ companyId, q, status, onSelect }: { companyId: string; q: string; status: string; onSelect: (status: string) => void }) {
  const [loaded, setLoaded] = useState<{ q: string; counts: QuoteCounts } | null>(null)
  const latest = useRef(0)
  const counts = loaded?.q === q ? loaded.counts : null
  const load = async () => {
    const turn = ++latest.current
    const query = new URLSearchParams({ company: companyId, q, counts: "1" })
    const response = await fetch(`/api/workspace/quotes?${query}`, { cache: "no-store" }).catch(() => null)
    const body = response?.ok ? ((await response.json().catch(() => null)) as { counts: QuoteCounts } | null) : null
    if (turn === latest.current) setLoaded(body ? { q, counts: body.counts } : null)
  }
  const options = [
    { id: "all", label: "All statuses", count: counts ? Object.values(counts).reduce((sum, count) => sum + count, 0) : null },
    ...QUOTE_LIST_FILTERS.map((id) => ({
      id,
      label: id === "expired" ? <QuoteStatusLabel status="sent" expired /> : <QuoteStatusLabel status={id} />,
      count: counts?.[id] ?? null
    }))
  ]
  return (
    <DropdownMenu onOpenChange={(open) => (open ? void load() : undefined)}>
      <DropdownMenuTrigger asChild>
        <FilterButton active={status === "all" ? 0 : 1} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-60">
        <DropdownMenuLabel>Status</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={status} onValueChange={onSelect}>
          {options.map((option) => (
            <DropdownMenuRadioItem key={option.id} value={option.id}>
              {option.label}
              {option.count === null ? null : (
                <span className="ml-auto text-muted-foreground tabular-nums">
                  {option.count}
                  <span className="sr-only"> {option.count === 1 ? "quote" : "quotes"}</span>
                </span>
              )}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
