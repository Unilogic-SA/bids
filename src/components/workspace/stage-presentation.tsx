import type { BidOutcome, BidStage } from "@/lib/workspace/types"
import { OUTCOME_LABELS, STAGE_LABELS } from "@/lib/workspace/types"
import { cn } from "@/lib/utils"

type BidState = BidStage | BidOutcome

const NEUTRAL = {
  trigger: "border-transparent bg-muted text-gray-600 hover:bg-muted/80 dark:text-neutral-300",
  dot: "bg-muted-foreground",
}

// State colour accompanies the label; it never replaces it. Every hue is a
// semantic token from globals.css, so light and dark themes stay in step.
const STATE_STYLES: Record<BidState, { trigger: string; dot: string }> = {
  saved: NEUTRAL,
  reviewing: {
    trigger: "border-transparent bg-warning-subtle text-warning hover:bg-warning-subtle/70",
    dot: "bg-warning",
  },
  preparing: {
    trigger: "border-transparent bg-primary/10 text-primary hover:bg-primary/15 dark:text-chart-1",
    dot: "bg-primary dark:bg-chart-1",
  },
  ready: {
    trigger: "border-transparent bg-info-subtle text-info hover:bg-info-subtle/70",
    dot: "bg-info",
  },
  submitted: {
    trigger: "border-transparent bg-success-subtle text-success hover:bg-success-subtle/70",
    dot: "bg-success",
  },
  won: {
    trigger: "border-transparent bg-success-subtle text-success hover:bg-success-subtle/70",
    dot: "bg-success",
  },
  unsuccessful: {
    trigger: "border-transparent bg-destructive/10 text-destructive hover:bg-destructive/15",
    dot: "bg-destructive",
  },
  not_bidding: NEUTRAL,
  withdrawn: NEUTRAL,
}

export function bidStateTriggerClass(state: BidState) {
  return STATE_STYLES[state].trigger
}

export function bidStateDotClass(state: BidState) {
  return STATE_STYLES[state].dot
}

export function BidStateLabel({ state, className }: { state: BidState; className?: string }) {
  const label =
    state in STAGE_LABELS ? STAGE_LABELS[state as BidStage] : OUTCOME_LABELS[state as BidOutcome]
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-2", className)}>
      <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", STATE_STYLES[state].dot)} />
      <span>{label}</span>
    </span>
  )
}
