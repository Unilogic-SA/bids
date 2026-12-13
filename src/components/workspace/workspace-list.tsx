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
import { AvatarGroup } from "@/components/ui/avatar"
import { UserAvatar } from "@/components/account/user-avatar"
import type { TodoMember } from "@/lib/workspace/todos"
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
  onBulkComplete: () => void
  items: WorkspaceEntry[]
  pending: Set<string>
  now: number
  onOpen: (bid: WorkspaceEntry) => void
  onStage: (bid: WorkspaceEntry, stage: BidStage) => void
  onOutcome: (bid: WorkspaceEntry, outcome: BidOutcome | null) => void
  onArchive: (bid: WorkspaceEntry) => void
  /** People in the workspace, for assignee initials; null while loading. */
  members: TodoMember[] | null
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
    <div className={selectedItems.length ? "pb-32 md:pb-28" : ""}>
      <div className="overflow-hidden border-y bg-card md:rounded-xl md:border-0 md:ring-1 md:ring-border">
        <Table>
          <TableHeader className="hidden md:table-header-group [&_th]:px-3">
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
                  <TableCell className="row-span-3 px-0 py-0 md:px-3 md:py-2.5">
                    <Checkbox
                      className="relative mt-1 cursor-pointer before:absolute before:-inset-3.5 before:content-[''] md:mt-0 md:before:hidden"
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
                      <TodoSummaryLine bid={bid} now={props.now} mobile={mobile} members={props.members} />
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
                  <TableCell className="col-span-2 col-start-2 row-start-2 flex min-w-0 items-center whitespace-normal px-0 py-0 text-xs md:table-cell md:px-3 md:py-2.5">
                    <BidDeadline bid={bid} mobile={mobile} />
                  </TableCell>
                  <TableCell className="col-start-3 row-start-3 flex items-center justify-end px-0 py-0 md:table-cell md:px-3 md:py-2.5">
                    <BidRowActions
                      bid={bid}
                      disabled={busy || props.pending.has(bid.id)}
                      onOpen={() => props.onOpen(bid)}
                      onRecordSubmission={() => props.onStage(bid, "submitted")}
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

/**
 * The row's own actions sit in one "..." menu, so the list has no row
 * buttons. Record submission shows only once a bid is ready to submit.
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
        {bid.stage === "ready" && !bid.archived_at && !bid.outcome ? (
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

/** Open to-dos, the next due date and who has them. Phones show only the date. */
function TodoSummaryLine({
  bid,
  now,
  mobile,
  members
}: {
  bid: WorkspaceEntry
  now: number
  mobile: boolean
  members: TodoMember[] | null
}) {
  if (!bid.todo_total) return null
  const next = bid.todo_next_due
  const due = next ? (
    <span className={cn("tabular-nums", isOverdue(next, now) && "text-destructive")}>
      Next: {dueLabel(next, now)}
    </span>
  ) : null
  if (mobile) return due ? <span className="text-xs text-muted-foreground">{due}</span> : null
  const people = (bid.todo_assignees ?? []).map((id) => {
    const member = members?.find((candidate) => candidate.id === id)
    return { name: member?.name ?? "Workspace member", avatarUrl: member?.avatarUrl ?? null }
  })
  const names = people.map((person) => person.name)
  return (
    <span className="flex items-center gap-2 text-xs text-muted-foreground">
      <span className="tabular-nums">
        {bid.todo_open
          ? `${bid.todo_open} open to-do${bid.todo_open === 1 ? "" : "s"}`
          : "All to-dos done"}
      </span>
      {due ? <span aria-hidden="true">·</span> : null}
      {due}
      {names.length && members ? (
        <AvatarGroup role="group" aria-label={`Assigned to ${names.join(", ")}`}>
          {people.map((person, index) => (
            <UserAvatar key={bid.todo_assignees[index]} size="sm" name={person.name} src={person.avatarUrl} title={person.name} fallbackClassName="text-[10px] font-normal" />
          ))}
        </AvatarGroup>
      ) : null}
    </span>
  )
}
