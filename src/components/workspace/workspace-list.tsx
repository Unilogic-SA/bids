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
import type {
  BidStage,
  BidOutcome,
  WorkspaceEntry
} from "@/lib/workspace/types"
import { BidStageMenu } from "./bid-stage-menu"
import { BidQuoteChip } from "@/components/quotes/bid-quote-chip"
type Props = {
  selectionDisabled: boolean
  onBulkComplete: () => void
  items: WorkspaceEntry[]
  pending: Set<string>
  now: number
  onOpen: (bid: WorkspaceEntry) => void
  onStage: (bid: WorkspaceEntry, stage: BidStage) => void
  onOutcome: (bid: WorkspaceEntry, outcome: BidOutcome | null) => void
}
export function WorkspaceList(props: Props) {
  const mobile = useIsMobile()
  const [selected, setSelected] = useState(new Set<string>())
  const [busy, setBusy] = useState(false)
  const eligible = props.items.filter((bid) => !props.pending.has(bid.id))
  const selectedItems = props.items.filter((bid) => selected.has(bid.id))
  const allSelected =
    eligible.length > 0 && eligible.every((bid) => selected.has(bid.id))
  return (
    <div className={selectedItems.length ? "pb-72 sm:pb-44 md:pb-32" : ""}>
      <div className="overflow-hidden border-y md:rounded-lg md:border">
        <Table>
          <TableHeader className="hidden md:table-header-group">
            <TableRow>
              <TableHead className="w-10">
                <Checkbox
                  className="cursor-pointer"
                  aria-label="Select all tenders on this page"
                  disabled={busy || props.selectionDisabled || !eligible.length}
                  checked={
                    allSelected
                      ? true
                      : selectedItems.length
                        ? "indeterminate"
                        : false
                  }
                  onCheckedChange={(checked) =>
                    setSelected(
                      checked
                        ? new Set(eligible.map((bid) => bid.id))
                        : new Set()
                    )
                  }
                />
              </TableHead>
              <TableHead className="min-w-56 md:w-2/5">Tender</TableHead>
              <TableHead>Bid stage</TableHead>
              <TableHead>Closing</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {props.items.map((bid) => {
              return (
                <TableRow
                  key={bid.id}
                  aria-selected={selected.has(bid.id)}
                  className="grid cursor-pointer hover:bg-transparent has-aria-expanded:bg-transparent grid-cols-[1.5rem_minmax(0,1fr)_minmax(0,1fr)] gap-x-2 gap-y-1 px-1 py-3.5 md:px-3 md:py-2.5 md:table-row md:p-0"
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
                  <TableCell className="row-span-2 px-0 py-0 md:px-3 md:py-2.5">
                    <Checkbox
                      className="relative mt-1 cursor-pointer before:absolute before:-inset-3 before:content-[''] md:mt-0 md:before:hidden"
                      aria-label={`Select ${bid.tender.title || bid.tender.tender_no || "saved tender"}`}
                      checked={selected.has(bid.id)}
                      disabled={
                        busy ||
                        props.selectionDisabled ||
                        props.pending.has(bid.id)
                      }
                      onCheckedChange={(checked) =>
                        setSelected((previous) => {
                          const next = new Set(previous)
                          if (checked) next.add(bid.id)
                          else next.delete(bid.id)
                          return next
                        })
                      }
                    />
                  </TableCell>
                  <TableCell className="col-span-2 min-w-0 whitespace-normal px-0 py-0 md:px-3 md:py-2.5">
                    <Tooltip open={mobile ? false : undefined}>
                      <TooltipTrigger asChild>
                        <Button
                          type="button"
                          data-workspace-open
                          variant="link"
                          className="h-auto w-full cursor-pointer justify-start whitespace-normal break-words p-0 text-left text-sm font-medium leading-snug text-foreground hover:text-primary dark:hover:text-chart-1"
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
                      {bid.checklist.length ? (
                        <span className="text-xs tabular-nums text-muted-foreground">
                          {bid.checklist.filter((item) => item.completed).length}/
                          {bid.checklist.length} to-dos done
                        </span>
                      ) : null}
                      <BidQuoteChip bidId={bid.id} />
                    </div>
                    <div className="mt-1">
                      <BidSignals bid={bid} now={props.now} />
                    </div>
                  </TableCell>
                  <TableCell className="col-start-2 px-0 py-1 md:px-3 md:py-2.5">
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
                  <TableCell className="flex min-w-0 items-center whitespace-normal px-0 py-1 text-xs md:table-cell md:px-3 md:py-2.5">
                    <BidDeadline bid={bid} now={props.now} mobile={mobile} />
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
          onClear={() => setSelected(new Set())}
          onDeselectUnavailable={() =>
            setSelected(
              (previous) =>
                new Set(
                  [...previous].filter(
                    (id) =>
                      !selectedItems.some(
                        (bid) =>
                          bid.id === id && (bid.archived_at || bid.outcome)
                      )
                  )
                )
            )
          }
          onComplete={(ids) => {
            setSelected(
              (previous) => new Set([...previous].filter((id) => !ids.has(id)))
            )
            props.onBulkComplete()
          }}
        />
      ) : null}
    </div>
  )
}
