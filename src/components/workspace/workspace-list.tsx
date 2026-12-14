"use client"
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell
} from "@/components/ui/table"
import { useIsMobile } from "@/hooks/use-mobile"
import { useState } from "react"
import { Checkbox } from "@/components/ui/checkbox"
import { WorkspaceBulkBar } from "./workspace-bulk-bar"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@/components/ui/tooltip"
import { BidDeadline, BidSignals } from "./bid-summary"
import { isWorkspaceControl } from "@/lib/workspace/interaction"
import type { BidOutcome, WorkspaceEntry } from "@/lib/workspace/types"
import { bidStatus, type BidStatus } from "@/lib/workspace/statuses"
import { BidStageMenu } from "./bid-stage-menu"
import { BidAssignees } from "./people-picker"
import { useRowSelection } from "./use-row-selection"
import { useBoard } from "./workspace-board"
import { BidQuoteChip } from "@/components/quotes/bid-quote-chip"
import { dueLabel, isOverdue } from "@/lib/workspace/todo-dates"
import { cn } from "@/lib/utils"
import { IconDots } from "@tabler/icons-react"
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
      <div className="overflow-hidden border-y bg-card md:rounded-xl md:border-0 md:ring-1 md:ring-border">
        <Table>
          <TableHeader className="hidden md:table-header-group [&_th]:px-3">
            <TableRow>
              <TableHead className="w-10">
                <Checkbox
                  className="cursor-pointer"
                  aria-label="Select all tenders on this page"
                  disabled={busy || props.selectionDisabled || !eligible.length}
                  checked={selection.all}
                  onCheckedChange={(checked) => selection.setAll(checked === true)}
                />
              </TableHead>
              <TableHead className="min-w-56 md:w-2/5">Tender</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Closing</TableHead>
              {props.assignees ? <TableHead>Assignee</TableHead> : null}
              <TableHead className="w-12">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {props.items.map((bid) => {
              return (
                <TableRow
                  key={bid.id}
                  aria-selected={selection.has(bid.id)}
                  className="grid cursor-pointer hover:bg-transparent has-aria-expanded:bg-transparent grid-cols-[1.5rem_minmax(0,1fr)_auto_auto] gap-x-2 gap-y-1 px-1 py-3.5 md:px-3 md:py-2.5 md:table-row md:p-0"
                  onClick={(event) => {
                    if (!isWorkspaceControl(event.target)) {
                      event.currentTarget
                        .querySelector<HTMLButtonElement>(
                          "[data-workspace-open]"
                        )
                        ?.focus()
                      props.onOpen(bid)
                    }
                  }}
                >
                  <TableCell className="row-span-3 px-0 py-0 md:px-3 md:py-2.5">
                    <Checkbox
                      className="relative mt-1 cursor-pointer before:absolute before:-inset-3.5 before:content-[''] md:mt-0 md:before:hidden"
                      aria-label={`Select ${bid.tender.title || bid.tender.tender_no || "saved tender"}`}
                      disabled={
                        busy ||
                        props.selectionDisabled ||
                        props.pending.has(bid.id)
                      }
                      {...selection.row(bid.id)}
                    />
                  </TableCell>
                  <TableCell className="col-span-3 min-w-0 whitespace-normal px-0 py-0 md:px-3 md:py-2.5">
                    <Tooltip open={mobile ? false : undefined}>
                      <TooltipTrigger asChild>
                        <Button
                          type="button"
                          data-workspace-open
                          variant="link"
                          className="h-auto max-md:h-auto w-full cursor-pointer justify-start whitespace-normal break-words p-0 text-left text-sm font-medium leading-snug text-foreground hover:text-primary dark:hover:text-chart-1"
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
                      {bid.tender.buyer_name || "Buyer not supplied"}
                      {bid.tender.tender_no ? (
                        <span className="hidden md:inline"> · {bid.tender.tender_no}</span>
                      ) : null}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 empty:hidden">
                      <TodoSummaryLine bid={bid} now={props.now} mobile={mobile} />
                      <BidQuoteChip bidId={bid.id} />
                    </div>
                    <div className="mt-1">
                      <BidSignals bid={bid} now={props.now} />
                    </div>
                  </TableCell>
                  <TableCell className="col-start-2 row-start-3 px-0 py-1 md:px-3 md:py-2.5">
                    <BidStageMenu
                      bid={bid}
                      disabled={busy || props.pending.has(bid.id)}
                      onStage={props.onStage}
                      onOutcome={props.onOutcome}
                    />
                    {bid.archived_at ? (
                      <Badge variant="secondary" className="ml-2">
                        Archived
                      </Badge>
                    ) : null}
                  </TableCell>
                  <TableCell className="col-span-3 col-start-2 row-start-2 flex min-w-0 items-center whitespace-normal px-0 py-0 text-xs md:table-cell md:px-3 md:py-2.5">
                    <BidDeadline bid={bid} mobile={mobile} />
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
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>
      {selectedItems.length > 0 ? (
        <WorkspaceBulkBar
          items={selectedItems}
          disabled={props.selectionDisabled}
          onBusy={setBusy}
          onClear={() => selection.setAll(false)}
          onFailed={selection.only}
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
        <Button
          data-workspace-control
          type="button"
          variant="ghost"
          size="icon-sm"
          disabled={disabled}
          aria-label={`More actions for ${title}`}
          onClick={(event) => event.stopPropagation()}
        >
          <IconDots />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-48"
        onClick={(event) => event.stopPropagation()}
      >
        <DropdownMenuItem onSelect={onOpen}>Open bid</DropdownMenuItem>
        {ready && !bid.archived_at && !bid.outcome ? (
          <DropdownMenuItem onSelect={onRecordSubmission}>
            Record submission
          </DropdownMenuItem>
        ) : null}
        {!bid.archived_at ? (
          <DropdownMenuItem onSelect={onArchive}>Archive</DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Open to-dos and the next due date. Phones show only the date. */
function TodoSummaryLine({
  bid,
  now,
  mobile
}: {
  bid: WorkspaceEntry
  now: number
  mobile: boolean
}) {
  if (!bid.todo_total) return null
  const next = bid.todo_next_due
  const due = next ? (
    <span className={cn("tabular-nums", isOverdue(next, now) && "text-destructive")}>
      Next: {dueLabel(next, now)}
    </span>
  ) : null
  if (mobile) return due ? <span className="text-xs text-muted-foreground">{due}</span> : null
  return (
    <span className="flex items-center gap-2 text-xs text-muted-foreground">
      <span className="tabular-nums">
        {bid.todo_open
          ? `${bid.todo_open} open to-do${bid.todo_open === 1 ? "" : "s"}`
          : "All to-dos done"}
      </span>
      {due ? <span aria-hidden="true">·</span> : null}
      {due}
    </span>
  )
}
