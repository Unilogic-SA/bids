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
import { BID_STAGES, type BidStage } from "@/lib/workspace/types"
import { cn } from "@/lib/utils"
import { bidStateDotClass } from "./stage-presentation"

const STAGE_LABELS: Record<BidStage, string> = {
  saved: "Saved",
  reviewing: "Reviewing",
  preparing: "Preparing",
  ready: "Ready",
  submitted: "Submitted"
}

/**
 * The one Filter menu on the Bids toolbar: a stage (counts cover every stage,
 * whichever is picked) and "Closing this week".
 */
export function WorkspaceFilterMenu({
  stage,
  counts,
  loading,
  week,
  onSelect,
  onWeekChange
}: {
  stage: BidStage | "all"
  counts: Record<BidStage, number>
  loading: boolean
  week: boolean
  onSelect: (stage: BidStage | "all") => void
  onWeekChange: (week: boolean) => void
}) {
  const total = BID_STAGES.reduce((sum, value) => sum + counts[value], 0)
  const options: { value: BidStage | "all"; label: string; count: number }[] = [
    { value: "all", label: "All stages", count: total },
    ...BID_STAGES.map((value) => ({
      value,
      label: STAGE_LABELS[value],
      count: counts[value]
    }))
  ]
  const active = (stage !== "all" ? 1 : 0) + (week ? 1 : 0)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="shrink-0"
          aria-label={active ? `Filter, ${active} on` : "Filter"}
        >
          <IconFilter data-icon="inline-start" />
          Filter
          {active ? (
            <Badge className="h-5 min-w-5 px-1.5 tabular-nums">{active}</Badge>
          ) : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56">
        <DropdownMenuLabel>Stage</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={stage}
          onValueChange={(value) => onSelect(value as BidStage | "all")}
        >
          {options.map(({ value, label, count }) => (
            <DropdownMenuRadioItem
              key={value}
              value={value}
              aria-label={`${label}, ${count} bid${count === 1 ? "" : "s"}`}
            >
              {value !== "all" ? (
                <span
                  aria-hidden="true"
                  className={cn("size-2 rounded-full", bidStateDotClass(value))}
                />
              ) : null}
              {label}
              <span
                aria-hidden="true"
                className={cn(
                  "ml-auto tabular-nums text-muted-foreground",
                  loading && "opacity-50"
                )}
              >
                {count}
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuCheckboxItem
          checked={week}
          onCheckedChange={(checked) => onWeekChange(checked === true)}
        >
          Closing this week
        </DropdownMenuCheckboxItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
