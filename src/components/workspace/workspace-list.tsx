"use client"
import { buyerDisplayName } from "@/lib/tenders/presentation"
import { TableCell } from "@/components/ui/table"
import { useIsMobile } from "@/hooks/use-mobile"
import { useState } from "react"
import { WorkspaceBulkBar } from "./workspace-bulk-bar"
import { IconArchive, IconArrowRight, IconCheck, IconRefresh } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@/components/ui/tooltip"
import { BidDeadline, BidSignals } from "./bid-summary"
import type { BidOutcome, WorkspaceEntry } from "@/lib/workspace/types"
import { bidStatus, type BidStatus } from "@/lib/workspace/statuses"
import { BidStageMenu } from "./bid-stage-menu"
import { BidAssignees } from "./people-picker"
import { ListBody, ListHead, ListRow, ListTable, RowMenuButton, SelectAllHead, SelectCell } from "./table-view"
import { useRowSelection } from "./use-row-selection"
import { useBoard } from "./workspace-board"
import { BidQuoteChip } from "@/components/quotes/bid-quote-chip"
import { dueLabel, isOverdue } from "@/lib/workspace/todo-dates"
import { cn } from "@/lib/utils"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu"
type Props = {
  selectionDisabled: boolean
  /** Several bids changed at once. */
  onChanged: () => void
  items: WorkspaceEntry[]
  pending: Set<string>
  now: number
  onOpen: (bid: WorkspaceEntry) => void
  onStage: (bid: WorkspaceEntry, status: BidStatus) => void
  onOutcome: (bid: WorkspaceEntry, outcome: BidOutcome | null) => void
  onRecordSubmission: (bid: WorkspaceEntry) => void
  /** Archives the bid, or restores an archived one. */
  onArchive: (bid: WorkspaceEntry) => void
  onAssign: (bids: WorkspaceEntry[], add: string[], remove: string[]) => void
  /** Shows the Assignee column. */
  assignees: boolean
}
export function WorkspaceList(props: Props) {
  const mobile = useIsMobile()
  const [busy, setBusy] = useState(false)
  const eligible = props.items.filter((bid) => !props.pending.has(bid.id))
  const selection = useRowSelection(eligible.map((bid) => bid.id))
  const selectedItems = eligible.filter((bid) => selection.has(bid.id))
  return (
    <div className={selectedItems.length ? "pb-24" : ""}>
      <ListTable
        head={
          <>
            <SelectAllHead selection={selection} label="Select all tenders on this page" disabled={busy || props.selectionDisabled || !eligible.length} />
            <ListHead className="min-w-40 md:w-2/5 xl:w-auto">Tender</ListHead>
            <ListHead className="xl:w-52">Status</ListHead>
            <ListHead className="xl:w-44">Closing date</ListHead>
            {props.assignees ? <ListHead className="xl:w-44">Assignee</ListHead> : null}
            <ListHead className="w-12">
              <span className="sr-only">Actions</span>
            </ListHead>
          </>
        }
      >
        <ListBody>
          {props.items.map((bid) => {
            return (
              <ListRow
                key={bid.id}
                selected={selection.has(bid.id)}
                className="grid-cols-[1.5rem_minmax(0,1fr)_auto_auto] gap-x-2 gap-y-1"
                onOpen={() => props.onOpen(bid)}
              >
                <SelectCell
                  className="row-span-3"
                  selection={selection}
                  id={bid.id}
                  name={bid.tender.title || bid.tender.tender_no || "saved tender"}
                  disabled={busy || props.selectionDisabled || props.pending.has(bid.id)}
                />
                <TableCell className="col-span-3 min-w-0 whitespace-normal px-0 py-0 md:px-3 md:py-2.5">
                  <Tooltip open={mobile ? false : undefined}>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        data-workspace-open
                        variant="link"
                        className="h-auto max-md:h-auto w-full cursor-pointer justify-start border-0 whitespace-normal break-words p-0 text-left text-sm font-medium leading-snug text-foreground underline-offset-4 group-hover/row:underline"
                        onClick={(event) => {
                          event.stopPropagation()
                          props.onOpen(bid)
                        }}
                      >
                        <span
                          className="line-clamp-2 min-w-0 break-words"
                          title={
                            bid.tender.title ||
                            bid.tender.tender_no ||
                            "Saved tender"
                          }
                        >
                          {bid.tender.title ||
                            bid.tender.tender_no ||
                            "Saved tender"}
                        </span>
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent
                      sideOffset={6}
                      className="pointer-events-none"
                    >
                      {bid.tender.title ||
                        bid.tender.tender_no ||
                        "Saved tender"}
                    </TooltipContent>
                  </Tooltip>
                  <p className="mt-1 break-words text-xs leading-relaxed text-muted-foreground">
                    {buyerDisplayName(bid.tender.buyer_name) || "Buyer not supplied"}
                    {bid.tender.tender_no ? (
                      <span className="hidden md:inline">{"\u00a0"}· {bid.tender.tender_no}</span>
                    ) : null}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-2 empty:hidden">
                    <TodoSummaryLine bid={bid} now={props.now} />
                    <BidQuoteChip bidId={bid.id} />
                  </div>
                  <div className="mt-1">
                    <BidSignals bid={bid} now={props.now} />
                  </div>
                </TableCell>
                <TableCell className="col-start-2 row-start-3 px-0 py-1 md:px-3 md:py-2.5">
                  <div className="flex items-center gap-2 md:max-xl:flex-col md:max-xl:items-start md:max-xl:gap-1">
                  <BidStageMenu
                    bid={bid}
                    disabled={busy || props.pending.has(bid.id)}
                    onStage={props.onStage}
                    onOutcome={props.onOutcome}
                  />
                  {bid.archived_at ? (
                    <Badge variant="secondary">Archived</Badge>
                  ) : null}
                  </div>
                </TableCell>
                <TableCell className="col-span-3 col-start-2 row-start-2 flex min-w-0 items-center whitespace-normal px-0 py-0 text-xs md:table-cell md:px-3 md:whitespace-nowrap md:py-2.5">
                  <BidDeadline bid={bid} now={props.now} />
                </TableCell>
                {props.assignees ? (
                  <TableCell className="col-start-3 row-start-3 flex items-center px-0 py-0 md:table-cell md:max-w-44 md:px-1.5 md:py-2.5">
                    <BidAssignees
                      ids={bid.assignees ?? []}
                      title={bid.tender.title || bid.tender.tender_no || "this bid"}
                      disabled={busy}
                      align={mobile ? "end" : "start"}
                      onChange={(add, remove) => props.onAssign([bid], add, remove)}
                    />
                  </TableCell>
                ) : null}
                <TableCell className="col-start-4 row-start-3 flex items-center justify-end px-0 py-0 md:table-cell md:px-3 md:py-2.5">
                  <BidRowActions
                    bid={bid}
                    disabled={busy || props.pending.has(bid.id)}
                    onOpen={() => props.onOpen(bid)}
                    onRecordSubmission={() => props.onRecordSubmission(bid)}
                    onArchive={() => props.onArchive(bid)}
                  />
                </TableCell>
              </ListRow>
            )
          })}
        </ListBody>
      </ListTable>
      {selectedItems.length > 0 ? (
        <WorkspaceBulkBar
          items={selectedItems}
          disabled={props.selectionDisabled}
          onBusy={setBusy}
          selection={selection}
          onAssign={props.onAssign}
          onChanged={props.onChanged}
        />
      ) : null}
    </div>
  )
}

/**
 * The row's own actions sit in one "..." menu, so the list has no row
 * buttons. Record submission shows on the last status before submitted.
 */
function BidRowActions({
  bid,
  disabled,
  onOpen,
  onRecordSubmission,
  onArchive
}: {
  bid: WorkspaceEntry
  disabled: boolean
  onOpen: () => void
  onRecordSubmission: () => void
  onArchive: () => void
}) {
  const title = bid.tender.title || bid.tender.tender_no || "saved tender"
  const statuses = useBoard().statuses.bid.statuses
  const before = statuses.filter((status) => status.group !== "submitted").at(-1)
  const ready = bid.stage === "ready" || bidStatus(bid, statuses).id === before?.id
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <RowMenuButton name={title} disabled={disabled} />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-52"
        onClick={(event) => event.stopPropagation()}
      >
        <DropdownMenuItem onSelect={onOpen}>
          <IconArrowRight />
          Open bid
        </DropdownMenuItem>
        {ready && !bid.archived_at && !bid.outcome ? (
          <DropdownMenuItem onSelect={onRecordSubmission}>
            <IconCheck />
            Record submission
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem onSelect={onArchive}>
          {bid.archived_at ? <IconRefresh /> : <IconArchive />}
          {bid.archived_at ? "Restore to workspace" : "Archive bid"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Open to-dos and the next due date. */
function TodoSummaryLine({
  bid,
  now
}: {
  bid: WorkspaceEntry
  now: number
}) {
  if (!bid.todo_total) return null
  const next = bid.todo_next_due
  const due = next ? (
    <span className={cn("tabular-nums", isOverdue(next, now) && "text-destructive")}>
      Next: {dueLabel(next, now)}
    </span>
  ) : null
  return (
    <span className="text-xs text-muted-foreground">
      <span className="tabular-nums">
        {bid.todo_open
          ? `${bid.todo_open} open to-do${bid.todo_open === 1 ? "" : "s"}`
          : "All to-dos done"}
      </span>
      {due ? " · " : null}
      {due}
    </span>
  )
}
