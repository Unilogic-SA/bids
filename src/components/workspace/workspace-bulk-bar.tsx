"use client"
import { useRef, useState } from "react"
import { toast } from "sonner"
import { IconCheck, IconX } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from "@/components/ui/dialog"
import {
  BID_STAGES,
  STAGE_LABELS,
  type BidStage,
  type WorkspaceEntry
} from "@/lib/workspace/types"
import { bulkStageSelection, updateBidStages } from "@/lib/workspace/bulk"
import { fromSastInput, sastInput } from "@/lib/workspace/presentation"
import { BidStateLabel } from "./stage-presentation"
import { useWorkspace } from "./workspace-provider"

type Props = {
  items: WorkspaceEntry[]
  disabled: boolean
  onBusy: (busy: boolean) => void
  onClear: () => void
  onDeselectUnavailable: () => void
  onComplete: (ids: Set<string>) => void
}
export function WorkspaceBulkBar({
  items,
  disabled,
  onBusy,
  onClear,
  onDeselectUnavailable,
  onComplete
}: Props) {
  const workspace = useWorkspace()
  const [stage, setStage] = useState<BidStage | "">("")
  const [busy, setBusy] = useState(false)
  const locked = useRef(false)
  const [confirming, setConfirming] = useState(false)
  const [submitted, setSubmitted] = useState(() => sastInput())
  const [failure, setFailure] = useState("")
  // Outcomes and archived records must be reopened deliberately before stage editing.
  const { blocked: blockedItems, changed } = bulkStageSelection(items, stage)
  const blocked = blockedItems.length > 0
  const submitting = stage === "submitted" && changed.length > 0
  const backward = changed.some((bid) => bid.stage === "submitted")
  async function apply() {
    if (!stage || locked.current || disabled || blocked) return
    locked.current = true
    setBusy(true)
    onBusy(true)
    setFailure("")
    const current = workspace.accountGuard()
    try {
      const result = await workspace.trackOperation(updateBidStages(
        items,
        stage,
        fromSastInput(submitted),
        current,
        workspace.update
      ))
      if (!result || !current()) return
      const { succeeded, updated, failed, message } = result
      if (updated)
        toast.success(
          `${updated} bid${updated === 1 ? "" : "s"} moved to ${STAGE_LABELS[stage].toLowerCase()}`
        )
      // Failures stay inline beside the selection, which remains in place.
      if (failed)
        setFailure(
          `${failed} tender${failed === 1 ? "" : "s"} could not be updated. ${message || "Please retry."}`
        )
      setConfirming(false)
      onComplete(succeeded)
    } finally {
      locked.current = false
      if (current()) {
        setBusy(false)
        onBusy(false)
      }
    }
  }
  return (
    <>
      <section
        aria-label="Edit selected tenders"
        className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 mx-auto max-w-2xl rounded-lg border bg-background p-2 shadow-md sm:px-3"
      >
        <div className="flex items-center gap-2 sm:flex-wrap">
          <span className="shrink-0 text-xs font-medium tabular-nums sm:mr-1" role="status">
            {items.length}
            <span className="sr-only sm:not-sr-only"> selected</span>
          </span>
          <Select
            value={stage}
            disabled={busy || disabled || blocked}
            onValueChange={(value) => setStage(value as BidStage)}
          >
            <SelectTrigger
              className="h-11 min-w-0 flex-1 sm:h-8 sm:w-44 sm:flex-none"
              aria-label="New stage for selected tenders"
            >
              <SelectValue placeholder="Change bid stage" />
            </SelectTrigger>
            <SelectContent>
              {BID_STAGES.map((value) => (
                <SelectItem key={value} value={value}>
                  <BidStateLabel state={value} />
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            size="sm"
            className="size-11 shrink-0 px-0 sm:h-8 sm:w-auto sm:px-2.5"
            aria-label={
              busy
                ? "Updating…"
                : `Update ${changed.length} bid${changed.length === 1 ? "" : "s"}`
            }
            disabled={busy || disabled || blocked || !stage || !changed.length}
            onClick={() => {
              if (submitting || backward) {
                setSubmitted(sastInput())
                setConfirming(true)
              } else void apply()
            }}
          >
            <IconCheck className="sm:hidden" aria-hidden="true" />
            <span className="hidden sm:inline" aria-hidden="true">
              {busy
                ? "Updating…"
                : `Update ${changed.length} bid${changed.length === 1 ? "" : "s"}`}
            </span>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="size-11 shrink-0 px-0 sm:ml-auto sm:h-8 sm:w-auto sm:px-2.5"
            aria-label="Clear selection"
            disabled={busy}
            onClick={onClear}
          >
            <IconX className="sm:hidden" aria-hidden="true" />
            <span className="hidden sm:inline" aria-hidden="true">
              Clear selection
            </span>
          </Button>
        </div>
        {blocked ? (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <p className="text-xs text-muted-foreground">
              {blockedItems.length} selected bid
              {blockedItems.length === 1 ? " needs" : "s need"} reopening before
              stage editing.
            </p>
            <Button
              size="sm"
              variant="ghost"
              className="h-11 text-xs sm:h-7"
              disabled={busy}
              onClick={onDeselectUnavailable}
            >
              Deselect unavailable
            </Button>
          </div>
        ) : null}
        {failure ? (
          <p className="mt-2 text-xs text-destructive" role="alert">
            {failure} Failed tenders remain selected.
          </p>
        ) : null}
      </section>
      <Dialog
        open={confirming}
        onOpenChange={(open) => {
          if (!busy) setConfirming(open)
        }}
      >
        <DialogContent
          onEscapeKeyDown={(event) => {
            if (busy) event.preventDefault()
          }}
          onInteractOutside={(event) => {
            if (busy) event.preventDefault()
          }}
        >
          <DialogHeader>
            <DialogTitle>
              {submitting
                ? "Record submissions for selected bids?"
                : "Move submitted bids back?"}
            </DialogTitle>
            <DialogDescription>
              {submitting
                ? "Only confirm bids you have already submitted outside OpenBids. The selected submission time applies to every changed bid. Preparation and unfinished to-dos are kept."
                : "Submission dates and references for bids moving back will be cleared. Your preparation stays available."}
            </DialogDescription>
          </DialogHeader>
          {submitting ? (
            <div className="space-y-2">
              <Label htmlFor="bulk-submitted-at">
                Actual submission time (SAST)
              </Label>
              <Input
                id="bulk-submitted-at"
                type="datetime-local"
                disabled={busy}
                value={submitted}
                onChange={(event) => setSubmitted(event.target.value)}
              />
            </div>
          ) : null}
          <DialogFooter>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setConfirming(false)}
            >
              Cancel
            </Button>
            <Button
              disabled={
                busy ||
                disabled ||
                (submitting &&
                  (!submitted ||
                    !Number.isFinite(
                      Date.parse(fromSastInput(submitted) || "")
                    )))
              }
              onClick={() => void apply()}
            >
              {busy ? "Updating…" : `Update ${changed.length} bids`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
