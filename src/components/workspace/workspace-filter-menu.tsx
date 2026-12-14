"use client"
import { IconFilter } from "@tabler/icons-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu"
import type { BidStatus } from "@/lib/workspace/statuses"
import { cn } from "@/lib/utils"
import { StatusLabel } from "./stage-presentation"

/**
 * The one Filter menu on the Bids toolbar: a status (counts cover every status,
 * whichever is picked), "Closing this week" and "Assigned to me".
 */
export function WorkspaceFilterMenu({
  statuses,
  status,
  counts,
  loading,
  week,
  mine,
  onSelect,
  onWeekChange,
  onMineChange
}: {
  statuses: BidStatus[]
  status: string
  counts: Record<string, number>
  loading: boolean
  week: boolean
  /** Null in a workspace of one, where every bid is yours. */
  mine: boolean | null
  onSelect: (status: string) => void
  onWeekChange: (week: boolean) => void
  onMineChange: (mine: boolean) => void
}) {
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0)
  const options = [{ id: "all", count: total, label: "All statuses" }, ...statuses.map((option) => ({ id: option.id, count: counts[option.id] ?? 0, label: option.label, look: option }))]
  const active = (status !== "all" ? 1 : 0) + (week ? 1 : 0) + (mine ? 1 : 0)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" className="shrink-0" aria-label={active ? `Filter, ${active} on` : "Filter"}>
          <IconFilter data-icon="inline-start" />
          Filter
          {active ? <Badge className="h-5 min-w-5 px-1.5 tabular-nums">{active}</Badge> : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-60">
        <DropdownMenuLabel>Status</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={status} onValueChange={onSelect}>
          {options.map((option) => (
            <DropdownMenuRadioItem key={option.id} value={option.id} aria-label={`${option.label}, ${option.count} bid${option.count === 1 ? "" : "s"}`}>
              {"look" in option ? <StatusLabel look={option.look} /> : option.label}
              <span aria-hidden="true" className={cn("ml-auto text-muted-foreground tabular-nums", loading && "opacity-50")}>
                {option.count}
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuCheckboxItem checked={week} onCheckedChange={(checked) => onWeekChange(checked === true)}>
          Closing this week
        </DropdownMenuCheckboxItem>
        {mine === null ? null : (
          <DropdownMenuCheckboxItem checked={mine} onCheckedChange={(checked) => onMineChange(checked === true)}>
            Assigned to me
          </DropdownMenuCheckboxItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
