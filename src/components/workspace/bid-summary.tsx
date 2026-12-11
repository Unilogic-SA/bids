"use client"
import {
  IconAlertTriangle,
  IconCalendar,
  IconClock,
  IconInfoCircle
} from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger
} from "@/components/ui/popover"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@/components/ui/tooltip"
import {
  attentionSignals,
  compactWorkspaceDate,
  closingUrgency,
  workspaceDate,
  type AttentionSignal
} from "@/lib/workspace/presentation"
import type { WorkspaceEntry } from "@/lib/workspace/types"
import { cn } from "@/lib/utils"

export function signalClass(kind: string) {
  return kind === "close" || kind === "briefing"
    ? "text-destructive"
    : kind === "deadline"
      ? "text-warning"
      : "text-muted-foreground"
}
export function SignalIcon({ kind }: { kind: string }) {
  const Icon =
    kind === "close"
      ? IconClock
      : kind === "briefing"
        ? IconCalendar
        : kind === "deadline"
          ? IconAlertTriangle
          : IconInfoCircle
  return <Icon aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
}
function Signal({ signal }: { signal: AttentionSignal }) {
  return (
    <p
      className={cn(
        "flex items-start gap-1.5 text-xs leading-relaxed",
        signalClass(signal.kind)
      )}
    >
      <SignalIcon kind={signal.kind} />
      <span>{signal.text}</span>
    </p>
  )
}
export type DeadlineActions = {
  disabled: boolean
  onRecordSubmission: () => void
  /** Left out where Archive already sits in the More menu (the bid modal). */
  onArchive?: () => void
}
/**
 * The ways out of a missed deadline, shown on the row and in the modal.
 * They sit inside a red alert, so each button sets its own text colour:
 * recording a submission is the main action (primary blue) and archiving is
 * not destructive, so it never inherits the alert's red.
 */
export function DeadlinePassedActions({
  disabled,
  onRecordSubmission,
  onArchive
}: DeadlineActions) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        data-workspace-control
        type="button"
        size="sm"
        disabled={disabled}
        onClick={(event) => {
          event.stopPropagation()
          onRecordSubmission()
        }}
      >
        Record submission
      </Button>
      {onArchive ? (
        <Button
          data-workspace-control
          type="button"
          size="sm"
          variant="outline"
          className="text-foreground"
          disabled={disabled}
          onClick={(event) => {
            event.stopPropagation()
            onArchive()
          }}
        >
          Archive
        </Button>
      ) : null}
    </div>
  )
}
export function BidSignals({
  bid,
  now,
  actions
}: {
  bid: WorkspaceEntry
  now: number
  actions?: DeadlineActions
}) {
  const signals = attentionSignals(bid, now)
  if (!signals.length) return null
  const passed = actions && signals.some((signal) => signal.passed)
  return (
    <div className="space-y-1.5">
    <div className="flex flex-wrap items-start gap-1.5">
      <div className="min-w-0 flex-1">
        <Signal signal={signals[0]} />
      </div>
      {signals.length > 1 ? (
        <Popover>
          <PopoverTrigger asChild>
            <Button
              data-workspace-control
              size="sm"
              variant="ghost"
              className="shrink-0 px-1.5 text-xs"
              aria-label={`Show all ${signals.length} alerts`}
            >
              +{signals.length - 1} alert{signals.length > 2 ? "s" : ""}
            </Button>
          </PopoverTrigger>
          <PopoverContent
            data-workspace-control
            onClick={(event) => event.stopPropagation()}
            onPointerDown={(event) => event.stopPropagation()}
            align="start"
            className="space-y-2 p-3"
            onOpenAutoFocus={(event) => event.preventDefault()}
          >
            {signals.map((signal) => (
              <Signal key={signal.kind} signal={signal} />
            ))}
          </PopoverContent>
        </Popover>
      ) : null}
    </div>
    {passed ? <DeadlinePassedActions {...actions} /> : null}
    </div>
  )
}
export function BidDeadline({
  bid,
  now,
  mobile
}: {
  bid: WorkspaceEntry
  now: number
  mobile?: boolean
}) {
  // The attention signal already says how urgent the deadline is; the date
  // only takes its colour so the two read together.
  const urgency = closingUrgency(bid, now)
  const tone =
    urgency === "Deadline passed" || urgency === "Today"
      ? "font-medium text-destructive"
      : urgency
        ? "font-medium text-warning"
        : undefined
  return (
    <div className={cn("flex flex-wrap items-center gap-1.5 text-xs leading-relaxed tabular-nums", tone)}>
      <Tooltip open={mobile ? false : undefined}>
        <TooltipTrigger asChild>
          <span
            tabIndex={0}
            className="cursor-help"
            aria-label={`Closing time: ${workspaceDate(bid.tender.closing_at)}`}
          >
            {compactWorkspaceDate(bid.tender.closing_at)}
          </span>
        </TooltipTrigger>
        <TooltipContent sideOffset={6} className="pointer-events-none">
          {workspaceDate(bid.tender.closing_at)}
        </TooltipContent>
      </Tooltip>
    </div>
  )
}
