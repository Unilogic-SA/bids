import type { BidOutcome, WorkspaceEntry } from "@/lib/workspace/types"
import { OUTCOME_LABELS } from "@/lib/workspace/types"
import { bidStatus, type BidStatus, type StatusColor } from "@/lib/workspace/statuses"
import { cn } from "@/lib/utils"

// State colour accompanies the label; it never replaces it. Every hue is a
// semantic token from globals.css, so light and dark themes stay in step.
const STYLES: Record<StatusColor, { trigger: string; dot: string }> = {
  gray: {
    trigger: "border-transparent bg-muted text-gray-600 hover:bg-muted/80 dark:text-neutral-300",
    dot: "bg-muted-foreground",
  },
  amber: {
    trigger: "border-transparent bg-warning-subtle text-warning hover:bg-warning-subtle/70",
    dot: "bg-warning",
  },
  blue: {
    trigger: "border-transparent bg-primary/10 text-primary hover:bg-primary/15 dark:text-chart-1",
    dot: "bg-primary dark:bg-chart-1",
  },
  teal: {
    trigger: "border-transparent bg-info-subtle text-info hover:bg-info-subtle/70",
    dot: "bg-info",
  },
  green: {
    trigger: "border-transparent bg-success-subtle text-success hover:bg-success-subtle/70",
    dot: "bg-success",
  },
  red: {
    trigger: "border-transparent bg-destructive/10 text-destructive hover:bg-destructive/15",
    dot: "bg-destructive",
  },
}

/** What a status or an outcome looks like. */
export type Look = { label: string; color: StatusColor }

const OUTCOME_COLORS: Record<BidOutcome, StatusColor> = { won: "green", unsuccessful: "red", not_bidding: "gray", withdrawn: "gray" }
export const outcomeLook = (outcome: BidOutcome): Look => ({ label: OUTCOME_LABELS[outcome], color: OUTCOME_COLORS[outcome] })
export const bidLook = (bid: WorkspaceEntry, statuses: BidStatus[]): Look => (bid.outcome ? outcomeLook(bid.outcome) : bidStatus(bid, statuses))

export const statusTriggerClass = (color: StatusColor) => STYLES[color].trigger

export function StatusDot({ color, className }: { color: StatusColor; className?: string }) {
  return <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", STYLES[color].dot, className)} />
}

export function StatusLabel({ look, className }: { look: Look; className?: string }) {
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-2", className)}>
      <StatusDot color={look.color} />
      <span className="truncate">{look.label}</span>
    </span>
  )
}
