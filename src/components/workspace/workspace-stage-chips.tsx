"use client"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { BID_STAGES, type BidStage } from "@/lib/workspace/types"
import { cn } from "@/lib/utils"
import { bidStateDotClass } from "./stage-presentation"

const CHIP_LABELS: Record<BidStage, string> = {
  saved: "Saved",
  reviewing: "Reviewing",
  preparing: "Preparing",
  ready: "Ready",
  submitted: "Submitted"
}

/** One stage at a time. Counts cover every stage, whichever chip is active. */
export function WorkspaceStageChips({
  stage,
  counts,
  loading,
  onSelect
}: {
  stage: BidStage | "all"
  counts: Record<BidStage, number>
  loading: boolean
  onSelect: (stage: BidStage | "all") => void
}) {
  const total = BID_STAGES.reduce((sum, value) => sum + counts[value], 0)
  const chips: { value: BidStage | "all"; label: string; count: number }[] = [
    { value: "all", label: "All", count: total },
    ...BID_STAGES.map((value) => ({
      value,
      label: CHIP_LABELS[value],
      count: counts[value]
    }))
  ]
  return (
    <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden">
      <ToggleGroup
        type="single"
        variant="outline"
        value={stage}
        onValueChange={(value) => {
          if (value) onSelect(value as BidStage | "all")
        }}
        aria-label="Filter by bid stage"
        className="flex-nowrap"
      >
        {chips.map(({ value, label, count }) => (
          <ToggleGroupItem
            key={value}
            value={value}
            aria-label={`${label}, ${count} bid${count === 1 ? "" : "s"}`}
            className="h-11 rounded-full px-3 data-[state=on]:border-foreground/30 sm:h-8"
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
                "tabular-nums text-muted-foreground",
                loading && "opacity-50"
              )}
            >
              {count}
            </span>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  )
}
