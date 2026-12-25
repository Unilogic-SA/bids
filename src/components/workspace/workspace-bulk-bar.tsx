"use client"
import { useRef, useState } from "react"
import { toast } from "sonner"
import { IconArchive, IconDots, IconListCheck, IconRefresh, IconTrash, IconUserPlus } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { DateTimeInput } from "@/components/date-input"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Label } from "@/components/ui/label"
import { isClosed, statusChange, statusPatch, updateBids } from "@/lib/workspace/bulk"
import { fromSastInput, sastInput, workspaceUndoPatch } from "@/lib/workspace/presentation"
import { outcomeLook, type BidStatus } from "@/lib/workspace/statuses"
import { OUTCOME_LABELS, type BidOutcome, type BidPatch, type WorkspaceEntry } from "@/lib/workspace/types"
import { NewTodoDialog } from "./new-todo-dialog"
import { PeoplePicker, sharedPeople } from "./people-picker"
import { StatusLabel } from "./stage-presentation"
import { STATUS_ITEM, StatusMenu } from "./status-menu"
import { BarButton, SelectionBar } from "./table-view"
import type { RowSelection } from "./use-row-selection"
import { useBoard } from "./workspace-board"
import { useWorkspace } from "./workspace-provider"

type Ask = { kind: "status"; status: BidStatus; submits: boolean; count: number } | { kind: "outcome"; outcome: BidOutcome } | { kind: "delete" } | { kind: "todo" }
const bids = (count: number) => `${count} bid${count === 1 ? "" : "s"}`

/** What can be done to every ticked bid: move it, give it to someone, add a to-do, archive or delete it. */
export function WorkspaceBulkBar({
  items,
  selection,
  disabled,
  onBusy,
  onAssign,
  onChanged
}: {
  items: WorkspaceEntry[]
  selection: RowSelection
  disabled: boolean
  onBusy: (busy: boolean) => void
  onAssign: (bids: WorkspaceEntry[], add: string[], remove: string[]) => void
  onChanged: () => void
}) {
  const workspace = useWorkspace()
  const { statuses } = useBoard()
  const list = statuses.bid.statuses
  const [working, setWorking] = useState<string | null>(null)
  const locked = useRef(false)
  const [ask, setAsk] = useState<Ask | null>(null)
  const [submitted, setSubmitted] = useState(() => sastInput())
  const [failure, setFailure] = useState("")
  // Finished and archived bids are reopened before anything else changes.
  const archived = items.every((bid) => bid.archived_at)
  const finished = !archived && items.every((bid) => bid.outcome)
  const active = items.every((bid) => !isClosed(bid))
  const people = sharedPeople(items.map((bid) => bid.assignees ?? []))
  const outcomes: BidOutcome[] = items.every((bid) => bid.stage === "submitted") ? ["won", "unsuccessful", "withdrawn"] : items.some((bid) => bid.stage === "submitted") ? ["withdrawn"] : ["not_bidding", "withdrawn"]

  /** One change to every bid, one after another; says what happened and offers to put it back. */
  async function run(label: string, targets: WorkspaceEntry[], patchFor: (bid: WorkspaceEntry) => BidPatch | null, said: (count: number) => string, undoable = true) {
    if (locked.current || disabled) return
    locked.current = true
    setWorking(label)
    onBusy(true)
    setFailure("")
    const current = workspace.accountGuard()
    try {
      const result = await workspace.trackOperation(updateBids(targets, patchFor, current, workspace.update))
      if (!result || !current()) return
      const { done, failed, message } = result
      setAsk(null)
      if (done.length) {
        const back = undoable
          ? done.flatMap(({ before, after }) => {
              const undo = workspaceUndoPatch(before, patchFor(before) ?? {})
              return undo && after ? [{ bid: { ...before, ...after }, undo }] : []
            })
          : []
        toast.success(said(done.length), {
          action: back.length === done.length ? { label: "Undo", onClick: () => void undo(back) } : undefined
        })
      }
      if (failed.size) {
        setFailure(`${bids(failed.size)} couldn’t be updated. ${message || "Please retry."}`)
        // Only the bids that didn't change stay ticked, to try again.
        selection.only(failed)
      }
      onChanged()
    } finally {
      locked.current = false
      if (current()) {
        setWorking(null)
        onBusy(false)
      }
    }
  }
  async function undo(back: { bid: WorkspaceEntry; undo: BidPatch }[]) {
    const current = workspace.accountGuard()
    const result = await workspace.trackOperation(updateBids(back.map((entry) => entry.bid), (bid) => back.find((entry) => entry.bid.id === bid.id)!.undo, current, workspace.update))
    if (!result || !current()) return
    if (result.failed.size) toast.error(`${bids(result.failed.size)} couldn’t be put back. ${result.message}`)
    onChanged()
  }
  async function remove() {
    if (locked.current) return
    locked.current = true
    setWorking("Deleting…")
    onBusy(true)
    const current = workspace.accountGuard()
    const failed = new Set<string>()
    let message = ""
    try {
      for (const bid of items) {
        if (!current()) return
        const result = await workspace.remove(bid.id, bid.version)
        if (result.ok) continue
        failed.add(bid.id)
        message = result.message
      }
      if (!current()) return
      setAsk(null)
      if (failed.size < items.length) toast.success(`${bids(items.length - failed.size)} permanently deleted`)
      if (failed.size) setFailure(`${bids(failed.size)} couldn’t be deleted. ${message}`)
      selection.only(failed)
      onChanged()
    } finally {
      locked.current = false
      if (current()) {
        setWorking(null)
        onBusy(false)
      }
    }
  }
  const move = (status: BidStatus) =>
    run("Moving…", items, (bid) => (isClosed(bid) ? null : statusPatch(bid, status, list, fromSastInput(submitted))), (count) => `${bids(count)} moved to ${status.label}`)
  function chooseStatus(status: BidStatus) {
    const { changed, submits, reverts } = statusChange(items, status, list)
    if (!changed.length) return void toast(`${items.length === 1 ? "It’s" : "They’re"} already on ${status.label}`)
    if (!submits.length && !reverts.length) return void move(status)
    setSubmitted(sastInput())
    setAsk({ kind: "status", status, submits: submits.length > 0, count: submits.length || reverts.length })
  }
  const archive = (on: boolean) => run(on ? "Archiving…" : "Restoring…", items, (bid) => (Boolean(bid.archived_at) === on ? null : { archive: on }), (count) => (on ? `${bids(count)} archived` : `${bids(count)} restored`))

  function confirm() {
    if (ask?.kind === "status") void move(ask.status)
    else if (ask?.kind === "delete") void remove()
    else if (ask?.kind === "outcome") {
      const said = OUTCOME_LABELS[ask.outcome].toLowerCase()
      void run("Saving…", items, () => ({ outcome: ask.outcome }), (count) => `${bids(count)} recorded as ${said}`, false)
    }
  }

  const submitTime = fromSastInput(submitted)
  const dialog =
    ask?.kind === "status"
      ? ask.submits
        ? {
            title: `Record ${ask.count === 1 ? "this submission" : `${ask.count} submissions`}?`,
            text: "Only confirm bids you have already submitted outside OpenBids. This time is recorded for each of them. Unfinished to-dos are kept.",
            action: "Mark submitted"
          }
        : {
            title: `Move ${bids(ask.count)} back?`,
            text: "The submission date and reference of the submitted ones will be cleared. Your preparation stays available.",
            action: "Move back"
          }
      : ask?.kind === "outcome"
        ? {
            title: `Record ${bids(items.length)} as ${OUTCOME_LABELS[ask.outcome].toLowerCase()}?`,
            text: "They move to Done. Your tender details, preparation and quotes stay as they are.",
            action: "Confirm"
          }
        : ask?.kind === "delete"
          ? {
              title: `Permanently delete ${bids(items.length)}?`,
              text: "This deletes the saved bids with their to-dos and files, for everyone in this workspace. It cannot be undone.",
              action: "Delete permanently"
            }
          : null

  return (
    <>
      <SelectionBar
        selection={selection}
        count={items.length}
        label="Change the selected bids"
        working={working}
        note={
          failure ? (
            <p className="px-2 pt-1 pb-0.5 text-xs text-destructive" role="alert">
              {failure} {items.length === 1 ? "It’s" : "They’re"} still selected.
            </p>
          ) : null
        }
      >
        {active ? (
          <StatusMenu
            kind="bid"
            current={null}
            align="center"
            onPick={chooseStatus}
            trigger={
              <Button type="button" size="sm" variant="ghost" disabled={disabled}>
                Status
              </Button>
            }
          />
        ) : null}
        <PeoplePicker
          several
          align="center"
          label="People on the selected bids"
          selected={people.selected}
          some={people.some}
          onPick={(id) => {
            if (!id) return
            const on = people.selected.includes(id)
            onAssign(items, on ? [] : [id], on ? [id] : [])
          }}
          trigger={
            <BarButton icon={<IconUserPlus data-icon="inline-start" />} disabled={disabled}>
              Assign
            </BarButton>
          }
        />
        {active ? (
          <BarButton icon={<IconListCheck data-icon="inline-start" />} disabled={disabled} onClick={() => setAsk({ kind: "todo" })}>
            Add to-do
          </BarButton>
        ) : null}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" size="icon-sm" variant="ghost" disabled={disabled} aria-label="More for the selected bids">
              <IconDots />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            {active ? (
              <>
                {outcomes.map((outcome) => (
                  <DropdownMenuItem key={outcome} className={STATUS_ITEM} onSelect={() => setAsk({ kind: "outcome", outcome })}>
                    <StatusLabel look={outcomeLook(outcome)} />
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
              </>
            ) : null}
            {finished ? (
              <DropdownMenuItem className={STATUS_ITEM} onSelect={() => void run("Reopening…", items, () => ({ outcome: null }), (count) => `${bids(count)} reopened`, false)}>
                <IconRefresh />
                Reopen
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem className={STATUS_ITEM} onSelect={() => void archive(!archived)}>
              {archived ? <IconRefresh /> : <IconArchive />}
              {archived ? "Restore to workspace" : "Archive"}
            </DropdownMenuItem>
            <DropdownMenuItem className={STATUS_ITEM} variant="destructive" onSelect={() => setAsk({ kind: "delete" })}>
              <IconTrash />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SelectionBar>
      {ask?.kind === "todo" ? (
        <NewTodoDialog
          bids={items.map((bid) => bid.id)}
          onClose={() => setAsk(null)}
          onDone={(added) => {
            toast.success(added === 1 ? "To-do added" : `To-do added to ${bids(added)}`)
            onChanged()
          }}
        />
      ) : null}
      <Dialog open={Boolean(dialog)} onOpenChange={(open) => (open || working ? undefined : setAsk(null))}>
        {dialog ? (
          <DialogContent showCloseButton={!working}>
            <DialogHeader>
              <DialogTitle>{dialog.title}</DialogTitle>
              <DialogDescription>{dialog.text}</DialogDescription>
            </DialogHeader>
            {ask?.kind === "status" && ask.submits ? (
              <div className="flex flex-col gap-2">
                <Label htmlFor="bulk-submitted-at">Actual submission time (SAST)</Label>
                <DateTimeInput id="bulk-submitted-at" max={sastInput().slice(0, 10)} disabled={Boolean(working)} value={submitted} onValueChange={setSubmitted} />
              </div>
            ) : null}
            <DialogFooter>
              <Button variant="outline" disabled={Boolean(working)} onClick={() => setAsk(null)}>
                Cancel
              </Button>
              <Button variant={ask?.kind === "delete" ? "destructive" : "default"} disabled={Boolean(working) || disabled || (ask?.kind === "status" && ask.submits && !submitTime)} onClick={confirm}>
                {working ?? dialog.action}
              </Button>
            </DialogFooter>
          </DialogContent>
        ) : null}
      </Dialog>
    </>
  )
}
