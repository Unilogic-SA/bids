"use client"
import dynamic from "next/dynamic"
import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { useAccount } from "@/components/account/account-provider"
import { DateTimeInput } from "@/components/date-input"
import { OutcomeQuoteField } from "@/components/quotes/outcome-quote-option"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { updateQuote } from "@/lib/quotes/actions"
import { followOutcome, type outcomeQuoteOffer } from "@/lib/quotes/outcome"
import { fetchAgain } from "@/lib/read-again"
import {
  fromSastInput,
  sastInput,
  workspaceMutationMessage,
  workspaceUndoPatch
} from "@/lib/workspace/presentation"
import { assignBids } from "@/lib/workspace/status-actions"
import type { BidStatus, WorkspaceStatuses } from "@/lib/workspace/statuses"
import type { TodoSummary } from "@/lib/workspace/todos"
import {
  OUTCOME_LABELS,
  type BidOutcome,
  type BidPatch,
  type MutationResult,
  type WorkspaceEntry
} from "@/lib/workspace/types"
import { BidPanelLoading } from "./bid-panel-loading"
import { useWorkspace } from "./workspace-provider"

const BidPanel = dynamic(
  () => import("./bid-panel").then((module) => module.BidPanel),
  { loading: () => <BidPanelLoading /> }
)
type Confirmation = {
  bid: WorkspaceEntry
  kind: "submit" | "backward" | "outcome" | "delete"
  /** Where the bid goes, for submit and backward. */
  status?: BidStatus
  outcome?: BidOutcome | null
}
/** People being put on bids, or taken off, shown before it is saved. */
type AssignOp = { bids: string[]; add: string[]; remove: string[] }
const withPeople = (bid: WorkspaceEntry, ops: AssignOp[]) => {
  const mine = ops.filter((op) => op.bids.includes(bid.id))
  if (!mine.length) return bid
  const assignees = mine.reduce(
    (people, op) => [...people.filter((id) => !op.remove.includes(id)), ...op.add.filter((id) => !people.includes(id))],
    bid.assignees ?? []
  )
  return { ...bid, assignees }
}

/**
 * The bid that is open (`?bid=` in the address), every change that can be made
 * to a bid, and the dialogs that confirm them. Any page that lists bids uses
 * this, so a bid opens and behaves the same everywhere. Render `panel` inside
 * `WorkspaceBoard` and `BidQuotesProvider`.
 */
export function useBidPanel({
  selectedId,
  onSelect,
  statuses,
  now,
  refresh,
  onRefresh,
  onItems
}: {
  selectedId: string | null
  /** Puts the open bid in the page's address, or takes it out. */
  onSelect: (id: string | null) => void
  statuses: WorkspaceStatuses
  now: number
  /** Changes when the page reads its bids again; the open bid is read again with them. */
  refresh: number
  onRefresh: () => void
  /** Shows a saved change on the bids the page lists, if it lists any. */
  onItems: (change: (item: WorkspaceEntry) => WorkspaceEntry) => void
}) {
  const { refreshAccount } = useAccount()
  const workspace = useWorkspace()
  const { identity, revision, accountGuard } = workspace
  const [selected, setSelected] = useState<WorkspaceEntry | null>(null)
  const [dismissedId, setDismissedId] = useState<string | null>(null)
  const [selectionError, setSelectionError] = useState(false)
  const [pending, setPending] = useState(new Set<string>())
  const [optimistic, setOptimistic] = useState<Record<string, Pick<WorkspaceEntry, "stage" | "status">>>({})
  const [assigning, setAssigning] = useState<AssignOp[]>([])
  const assignQueue = useRef<Promise<unknown>>(Promise.resolve())
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)
  // Recording an outcome can move the bid's sent quote along (#162).
  const [quoteOffer, setQuoteOffer] = useState<ReturnType<typeof outcomeQuoteOffer>>(null)
  const [followQuote, setFollowQuote] = useState(true)
  const [quoteRefresh, setQuoteRefresh] = useState(0)
  const [submitted, setSubmitted] = useState(() => sastInput())
  const [reference, setReference] = useState("")
  const patchLocks = useRef(new Set<string>())
  const confirmationLock = useRef(false)
  const [opener, setOpener] = useState<HTMLElement | null>(null)
  const [atTodos, setAtTodos] = useState(false)
  const selectedRequest = useRef(0)
  const selectedRef = useRef<WorkspaceEntry | null>(null)
  if (dismissedId && selectedId !== dismissedId) setDismissedId(null)
  const open = Boolean(selectedId && dismissedId !== selectedId)
  useEffect(() => {
    if (!identity || !selectedId || dismissedId === selectedId) return
    const request = ++selectedRequest.current
    const controller = new AbortController()
    const current = accountGuard()
    const load = async () => {
      setSelectionError(false)
      try {
        const response = await fetchAgain(
          `/api/workspace?company=${workspace.companyId}&bid=${encodeURIComponent(selectedId)}`,
          {
            cache: "no-store",
            credentials: "same-origin",
            signal: controller.signal
          }
        )
        if (response.status === 403) refreshAccount()
        if (!response.ok) throw new Error("Bid unavailable")
        const bid = (await response.json()) as WorkspaceEntry
        if (
          current() &&
          !controller.signal.aborted &&
          request === selectedRequest.current
        ) {
          selectedRef.current = bid
          setSelected(bid)
        }
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return
        if (current() && request === selectedRequest.current)
          setSelectionError(true)
      }
    }
    void load()
    return () => controller.abort()
  }, [selectedId, dismissedId, identity, revision, refresh, accountGuard, workspace.companyId, refreshAccount])
  /** `at: "todos"` scrolls the panel to the bid's to-dos. */
  function openBidById(id: string, at?: "todos") {
    selectedRequest.current++
    setDismissedId(null)
    setAtTodos(at === "todos")
    setOpener(document.activeElement as HTMLElement | null)
    onSelect(id)
  }
  function openBid(bid: WorkspaceEntry) {
    selectedRequest.current++
    setDismissedId(null)
    setAtTodos(false)
    setOpener(document.activeElement as HTMLElement | null)
    selectedRef.current = bid
    setSelected(bid)
    onSelect(bid.id)
  }
  function closeBid() {
    selectedRequest.current++
    setDismissedId(selectedId)
    selectedRef.current = null
    setSelected(null)
    onSelect(null)
  }
  async function patch(
    bid: WorkspaceEntry,
    changes: BidPatch,
    version = bid.version,
    undoable = true
  ): Promise<MutationResult> {
    if (patchLocks.current.has(bid.id))
      return {
        ok: false,
        code: "unavailable",
        message: "This bid is already being updated."
      }
    patchLocks.current.add(bid.id)
    const current = accountGuard()
    setPending((previous) => new Set(previous).add(bid.id))
    const { stage: nextStage, status: nextStatus = null } = changes
    if (nextStage && (nextStage !== "submitted" || bid.stage === "submitted"))
      setOptimistic((previous) => ({ ...previous, [bid.id]: { stage: nextStage, status: nextStatus } }))
    let result: MutationResult
    try {
      result = await workspace.update(bid.id, version, changes)
    } catch {
      result = {
        ok: false,
        code: "unavailable",
        message: "Your change could not be saved. Please retry."
      }
    } finally {
      patchLocks.current.delete(bid.id)
    }
    if (current()) {
      setPending((previous) => {
        const next = new Set(previous)
        next.delete(bid.id)
        return next
      })
      setOptimistic((previous) => {
        const next = { ...previous }
        delete next[bid.id]
        return next
      })
      const updated = result.ok ? result.bid : result.bid
      const entry = updated ? { ...bid, ...updated } : null
      if (entry) {
        onItems((item) => (item.id === bid.id ? entry : item))
        if (selectedRef.current?.id === bid.id) {
          selectedRef.current = entry
          setSelected(entry)
        }
      }
      if (!result.ok) {
        toast.error(result.message)
        onRefresh()
      } else {
        const undo = undoable && entry ? workspaceUndoPatch(bid, changes) : null
        const moved = statuses.bid.statuses.find((status) => status.id === changes.status)
        toast.success(workspaceMutationMessage(changes, moved?.label), {
          action: undo && entry
            ? { label: "Undo", onClick: () => void patch(entry, undo, entry.version, false) }
            : undefined
        })
      }
    }
    return result
  }
  function todoCounts(bid: WorkspaceEntry, counts: TodoSummary) {
    const apply = (item: WorkspaceEntry) =>
      item.id === bid.id &&
      (item.todo_total !== counts.todo_total ||
        item.todo_open !== counts.todo_open ||
        item.todo_next_due !== counts.todo_next_due ||
        item.todo_assignees.join() !== counts.todo_assignees.join())
        ? { ...item, ...counts }
        : item
    onItems(apply)
    if (selectedRef.current?.id === bid.id) {
      const next = apply(selectedRef.current)
      if (next !== selectedRef.current) {
        selectedRef.current = next
        setSelected(next)
      }
    }
  }
  function stage(bid: WorkspaceEntry, status: BidStatus) {
    const submitting = status.group === "submitted"
    // Moving between statuses on the same side of a submission asks nothing.
    if (submitting === (bid.stage === "submitted")) return void patch(bid, { stage: status.group, status: status.id })
    if (submitting) {
      setSubmitted(sastInput())
      setReference("")
    }
    setConfirmation({ bid, kind: submitting ? "submit" : "backward", status })
  }
  const recordSubmission = (bid: WorkspaceEntry) => stage(bid, statuses.bid.statuses.find((status) => status.id === "submitted")!)
  /** Shows at once; changes save one after another, so the last tick wins. */
  function assign(bids: WorkspaceEntry[], add: string[], remove: string[]) {
    const companyId = workspace.companyId
    if (!companyId) return
    const op: AssignOp = { bids: bids.map((bid) => bid.id), add, remove }
    const current = accountGuard()
    setAssigning((previous) => [...previous, op])
    assignQueue.current = assignQueue.current.then(async () => {
      if (!current()) return
      const result = await workspace.trackOperation(assignBids(companyId, op.bids, add, remove)).catch(() => null)
      if (!current()) return
      if (result?.ok) {
        onItems((item) => withPeople(item, [op]))
        if (selectedRef.current) {
          selectedRef.current = withPeople(selectedRef.current, [op])
          setSelected(selectedRef.current)
        }
      } else toast.error(result?.message ?? "That couldn’t be saved. Try again.")
      setAssigning((previous) => previous.filter((entry) => entry !== op))
      onRefresh()
    })
  }
  function outcome(bid: WorkspaceEntry, value: BidOutcome | null) {
    setFollowQuote(true)
    setConfirmation({ bid, kind: "outcome", outcome: value })
  }
  async function confirm() {
    if (!confirmation || confirmationLock.current) return
    confirmationLock.current = true
    try {
      const { bid, kind } = confirmation
      const current = accountGuard()
      if (kind === "delete") {
        setPending((previous) => new Set(previous).add(bid.id))
        const result = await workspace.remove(bid.id, bid.version)
        if (!current()) return
        setPending((previous) => {
          const next = new Set(previous)
          next.delete(bid.id)
          return next
        })
        if (!result.ok) {
          toast.error(result.message)
          return
        }
        setConfirmation(null)
        closeBid()
        toast.success("Bid permanently deleted")
        return
      }
      const changes: BidPatch =
        kind === "submit"
          ? {
              stage: "submitted",
              status: confirmation.status?.id ?? "submitted",
              submitted_at: fromSastInput(submitted),
              submission_reference: reference || null
            }
          : kind === "backward"
            ? { stage: confirmation.status!.group, status: confirmation.status!.id }
            : { outcome: confirmation.outcome ?? null }
      // The offer the dialog showed, taken before the dialog closes.
      const offer = kind === "outcome" && followQuote ? quoteOffer : null
      const result = await patch(bid, changes)
      if (result.ok && current()) setConfirmation(null)
      // The outcome is saved first; a quote that doesn't follow never undoes it.
      if (result.ok && offer && workspace.companyId) {
        const companyId = workspace.companyId
        const failed = await followOutcome(offer, (id, version, status) => updateQuote(companyId, id, version, { status }))
        if (!current()) return
        if (failed) toast.error(failed)
        setQuoteRefresh((previous) => previous + 1)
      }
    } finally {
      confirmationLock.current = false
    }
  }
  const confirmationPending = Boolean(
    confirmation && pending.has(confirmation.bid.id)
  )
  const shown = (bid: WorkspaceEntry) => withPeople({ ...bid, ...optimistic[bid.id] }, assigning)
  const panel = (
    <>
      {open && selected?.id === selectedId ? (
        <BidPanel
          key={selected.id}
          bid={shown(selected)}
          opener={opener}
          atTodos={atTodos}
          pending={pending.has(selected.id)}
          now={now}
          onClose={closeBid}
          onPatch={patch}
          onStage={stage}
          onOutcome={outcome}
          onRecordSubmission={recordSubmission}
          onAssign={assign}
          onDelete={(bid) => setConfirmation({ bid, kind: "delete" })}
          onTodoCounts={todoCounts}
        />
      ) : open && selectionError ? (
        <Alert variant="destructive">
          <AlertDescription className="flex flex-wrap items-center gap-x-3 gap-y-2">
            This bid could not be opened.
            <Button
              size="sm"
              onClick={() => onRefresh()}
            >
              Retry
            </Button>
            <Button size="sm" variant="outline" className="text-foreground" onClick={closeBid}>
              Close
            </Button>
          </AlertDescription>
        </Alert>
      ) : open ? (
        <BidPanelLoading />
      ) : null}
      <Dialog
        open={Boolean(confirmation)}
        onOpenChange={(open) => {
          if (!open && !confirmationPending) setConfirmation(null)
        }}
      >
        <DialogContent
          showCloseButton={!confirmationPending}
          onEscapeKeyDown={(event) => {
            if (confirmationPending) event.preventDefault()
          }}
          onInteractOutside={(event) => {
            if (confirmationPending) event.preventDefault()
          }}
          className="[&_button:not(:disabled)]:cursor-pointer [&_button:disabled]:cursor-not-allowed"
        >
          <DialogHeader>
            <DialogTitle>
              {confirmation?.kind === "submit"
                ? "Already submitted this bid?"
                : confirmation?.kind === "backward"
                  ? "Move this bid back?"
                  : confirmation?.kind === "delete"
                    ? "Permanently delete this bid?"
                    : confirmation?.outcome
                      ? `Record ${OUTCOME_LABELS[confirmation.outcome].toLowerCase()}?`
                      : "Reopen this bid?"}
            </DialogTitle>
            <DialogDescription>
              {confirmation?.kind === "submit"
                ? "Record the submission you made outside OpenBids. OpenBids does not submit your tender."
                : confirmation?.kind === "backward"
                  ? "The current submission date and reference will be cleared. Your preparation stays available."
                  : confirmation?.kind === "delete"
                    ? "This permanently deletes the saved bid with its to-dos and files, for everyone in this workspace. This cannot be undone."
                    : "Your tender details and preparation will be kept."}
            </DialogDescription>
          </DialogHeader>
          {confirmation?.kind === "submit" ? (
            <div className="space-y-4">
              <div className="grid gap-1.5">
                <Label htmlFor="submitted-at">Actual submission time (SAST)</Label>
                <DateTimeInput id="submitted-at" max={sastInput().slice(0, 10)} value={submitted} onValueChange={setSubmitted} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="submission-reference">Reference or link (optional)</Label>
                <Input id="submission-reference" maxLength={500} value={reference} onChange={(event) => setReference(event.target.value)} />
              </div>
              {confirmation.bid.todo_open > 0 ? (
                <p className="text-xs text-muted-foreground">
                  Some to-dos are not done. You can still record a
                  submission if preparation happened elsewhere.
                </p>
              ) : null}
            </div>
          ) : null}
          {confirmation?.kind === "outcome" ? (
            <OutcomeQuoteField
              bidId={confirmation.bid.id}
              outcome={confirmation.outcome ?? null}
              checked={followQuote}
              disabled={confirmationPending}
              onCheckedChange={setFollowQuote}
              onOffer={setQuoteOffer}
            />
          ) : null}
          <DialogFooter>
            <Button
              variant="outline"
              disabled={confirmationPending}
              onClick={() => setConfirmation(null)}
            >
              Cancel
            </Button>
            <Button
              variant={
                confirmation?.kind === "delete" ? "destructive" : "default"
              }
              disabled={
                Boolean(confirmation && pending.has(confirmation.bid.id)) ||
                (confirmation?.kind === "submit" && !submitted)
              }
              onClick={() => void confirm()}
            >
              {confirmation?.kind === "submit"
                ? "Mark submitted"
                : confirmation?.kind === "delete"
                  ? "Delete permanently"
                  : "Confirm"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
  return { open, panel, pending, quoteRefresh, shown, openBid, openBidById, patch, stage, outcome, recordSubmission, assign }
}
