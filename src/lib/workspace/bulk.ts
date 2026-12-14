import { bidStatus, type BidStatus } from "./statuses"
import type { BidPatch, MutationResult, WorkspaceBid, WorkspaceEntry } from "./types"

/** Finished and archived bids are reopened before they move. */
export const isClosed = (bid: Pick<WorkspaceEntry, "outcome" | "archived_at">) => Boolean(bid.outcome || bid.archived_at)

/** The change that gives a bid this status, or null when it already has it. */
export function statusPatch(bid: WorkspaceEntry, status: BidStatus, statuses: BidStatus[], submittedAt: string | null): BidPatch | null {
  if (bidStatus(bid, statuses).id === status.id) return null
  const patch: BidPatch = { stage: status.group, status: status.id }
  // A bid already submitted keeps the date and reference it has.
  return status.group === "submitted" && bid.stage !== "submitted" ? { ...patch, submitted_at: submittedAt, submission_reference: null } : patch
}

/** What choosing a status would do to these bids, so the bar knows what to ask first. */
export function statusChange(items: WorkspaceEntry[], status: BidStatus, statuses: BidStatus[]) {
  const changed = items.filter((bid) => !isClosed(bid) && statusPatch(bid, status, statuses, null))
  return {
    changed,
    submits: changed.filter((bid) => status.group === "submitted" && bid.stage !== "submitted"),
    reverts: changed.filter((bid) => status.group !== "submitted" && bid.stage === "submitted")
  }
}

export type BulkResult = {
  /** Bids that changed: as they were, and as saved. */
  done: { before: WorkspaceEntry; after: WorkspaceBid | null }[]
  failed: Set<string>
  message: string
}
/**
 * Changes bids one after another, each from the version on screen, so nothing
 * newer is overwritten. One failure doesn't stop the rest. Null when the
 * account changed part-way.
 */
export async function updateBids(
  items: WorkspaceEntry[],
  patchFor: (bid: WorkspaceEntry) => BidPatch | null,
  current: () => boolean,
  update: (id: string, version: number, patch: BidPatch) => Promise<MutationResult>
): Promise<BulkResult | null> {
  const result: BulkResult = { done: [], failed: new Set(), message: "" }
  for (const bid of items) {
    if (!current()) return null
    const patch = patchFor(bid)
    if (!patch) continue
    const saved = await update(bid.id, bid.version, patch).catch((): MutationResult => ({ ok: false, code: "unavailable", message: "Please retry." }))
    if (!current()) return null
    if (saved.ok) result.done.push({ before: bid, after: saved.bid })
    else {
      result.failed.add(bid.id)
      // The bid's own message talks about a draft; here nothing was being written.
      result.message = saved.code === "conflict" ? "Someone else just changed it, so check it and try again." : saved.message
    }
  }
  return result
}
