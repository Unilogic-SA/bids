"use client"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { bidLook, bidStatus, outcomeLook, type BidStatus } from "@/lib/workspace/statuses"
import type { BidOutcome, WorkspaceEntry } from "@/lib/workspace/types"
import { StatusLabel } from "./stage-presentation"
import { STATUS_ITEM, StatusButton, StatusMenu } from "./status-menu"
import { useBoard } from "./workspace-board"

/** A bid's status, and how it ended. */
export function BidStageMenu({
  bid,
  disabled,
  onStage,
  onOutcome
}: {
  bid: WorkspaceEntry
  disabled?: boolean
  onStage: (bid: WorkspaceEntry, status: BidStatus) => void
  onOutcome: (bid: WorkspaceEntry, outcome: BidOutcome | null) => void
}) {
  const { statuses } = useBoard()
  const list = statuses.bid.statuses
  const trigger = <StatusButton look={bidLook(bid, list)} disabled={disabled} aria-label={`Change status for ${bid.tender.tender_no || bid.tender.title}`} />
  const outcomes: BidOutcome[] = bid.stage === "submitted" ? ["won", "unsuccessful", "withdrawn"] : ["not_bidding", "withdrawn"]
  return (
    <div className="inline-flex max-w-full" data-workspace-control onPointerDown={(event) => event.stopPropagation()} onClick={(event) => event.stopPropagation()}>
      {bid.outcome ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem className={STATUS_ITEM} onSelect={() => onOutcome(bid, null)}>
              Reopen bid
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <StatusMenu kind="bid" current={bidStatus(bid, list).id} onPick={(status) => onStage(bid, status)} trigger={trigger}>
          <DropdownMenuSeparator />
          {outcomes.map((outcome) => (
            <DropdownMenuItem key={outcome} className={STATUS_ITEM} onSelect={() => onOutcome(bid, outcome)}>
              <StatusLabel look={outcomeLook(outcome)} />
            </DropdownMenuItem>
          ))}
        </StatusMenu>
      )}
    </div>
  )
}
