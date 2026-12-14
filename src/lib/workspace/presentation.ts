import { differenceInSastCalendarDays } from "@/lib/sast-date"
import {
  OUTCOME_LABELS,
  type BidPatch,
  type WorkspaceEntry,
  type WorkspaceTender
} from "./types"
export function workspaceDate(value: string | null) {
  if (!value || !Number.isFinite(Date.parse(value))) return "Not supplied"
  return (
    new Intl.DateTimeFormat("en-ZA", {
      timeZone: "Africa/Johannesburg",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23"
    }).format(new Date(value)) + " SAST"
  )
}
export function sastInput(value: string | null = new Date().toISOString()) {
  return value
    ? new Date(Date.parse(value) + 7200000).toISOString().slice(0, 16)
    : ""
}
export function fromSastInput(value: string) {
  return value ? new Date(`${value}:00+02:00`).toISOString() : null
}
export function tenderHref(tender: WorkspaceTender) {
  return `/tenders/${encodeURIComponent(tender.ocid)}`
}
export type AttentionSignal = {
  kind: string
  text: string
  /** The closing time has passed and the bid was never submitted. */
  passed?: true
}
export function attentionSignals(
  bid: WorkspaceEntry,
  now = Date.now()
): AttentionSignal[] {
  const signals: AttentionSignal[] = []
  const tender = bid.tender
  if (!bid.source_available)
    signals.push({
      kind: "source",
      text: "Tender source unavailable — showing saved details"
    })
  else if (
    tender.derived_status === "cancelled" ||
    tender.derived_status === "withdrawn"
  )
    signals.push({
      kind: "source",
      text: "Tender marked cancelled by its source — review before continuing"
    })
  if (
    bid.source_available &&
    validTimestamp(tender.closing_at) !==
      validTimestamp(bid.acknowledged_closing_at)
  )
    signals.push({
      kind: "deadline",
      text: "Deadline changed — review the new closing time"
    })
  const active = !bid.archived_at && !bid.outcome
  if (
    active &&
    tender.compulsory_briefing &&
    tender.briefing_datetime &&
    !briefingAttended(bid)
  ) {
    const days = differenceInSastCalendarDays(tender.briefing_datetime, now)
    if (Date.parse(tender.briefing_datetime) < now)
      signals.push({
        kind: "briefing",
        text: "Compulsory briefing passed — confirm attendance"
      })
    else if (days !== null && days <= 1)
      signals.push({
        kind: "briefing",
        text: `Compulsory briefing ${days === 0 ? "today" : "tomorrow"} — not marked attended`
      })
  }
  if (active && bid.stage !== "submitted" && tender.closing_at) {
    const days = differenceInSastCalendarDays(tender.closing_at, now)
    if (Date.parse(tender.closing_at) < now)
      signals.push({
        kind: "close",
        text: "Submission deadline passed — confirm submission or archive",
        passed: true
      })
    else if (days !== null && days <= 2)
      signals.push({
        kind: "close",
        text: `Closes ${days === 0 ? "today" : days === 1 ? "tomorrow" : "in 2 days"} — ${bid.stage === "preparing" ? "still preparing" : "not submitted"}`
      })
  }
  return signals.sort((a, b) => signalPriority(a.kind) - signalPriority(b.kind))
}
/**
 * Attendance is its own field since #141. The migration copied ticked
 * "Attend compulsory briefing" items into it, so the field alone decides and
 * Undo always clears it. An old item is just a to-do now.
 */
export function briefingAttended(
  bid: Pick<WorkspaceEntry, "briefing_attended_at">
) {
  return Boolean(bid.briefing_attended_at)
}
export function summarizeBid(
  bid: import("./types").WorkspaceBid & { todo_total?: number }
): import("./types").SavedBid {
  return {
    id: bid.id,
    tender_ocid: bid.tender_ocid,
    stage: bid.stage,
    outcome: bid.outcome,
    archived_at: bid.archived_at,
    version: bid.version,
    has_work:
      bid.stage !== "saved" ||
      Boolean(
        bid.outcome ||
        bid.notes ||
        bid.next_action ||
        bid.next_action_due_at ||
        bid.checklist_initialized ||
        bid.todo_total ||
        bid.briefing_attended_at ||
        bid.submitted_at ||
        bid.submission_reference
      )
  }
}

function validTimestamp(value: string | null) {
  const timestamp = value ? Date.parse(value) : NaN
  return Number.isFinite(timestamp) ? timestamp : null
}
function signalPriority(kind: string) {
  return ["close", "briefing", "deadline", "source"].indexOf(kind)
}
export function compactWorkspaceDate(value: string | null) {
  if (validTimestamp(value) === null) return "Not supplied"
  return new Intl.DateTimeFormat("en-ZA", {
    timeZone: "Africa/Johannesburg",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).format(new Date(value!))
}
export function closingUrgency(bid: WorkspaceEntry, now: number) {
  const timestamp = validTimestamp(bid.tender.closing_at)
  if (
    timestamp === null ||
    bid.stage === "submitted" ||
    bid.outcome ||
    bid.archived_at
  )
    return null
  if (timestamp < now) return "Deadline passed"
  const days = differenceInSastCalendarDays(timestamp, now)
  return days === 0
    ? "Today"
    : days === 1
      ? "Tomorrow"
      : days === 2
        ? "2 days left"
        : null
}
/**
 * The change that puts a one-step board edit back, offered as the toast's
 * Undo. Submissions and outcomes have their own confirm steps, so they get
 * none. To-dos save on their own and never go through this patch.
 */
export function workspaceUndoPatch(
  before: Pick<WorkspaceEntry, "stage" | "archived_at"> &
    Partial<Pick<WorkspaceEntry, "briefing_attended_at" | "status">>,
  changes: BidPatch
): BidPatch | null {
  const keys = Object.keys(changes).filter((key) => key !== "status")
  if (keys.length !== 1) return null
  if (changes.briefing_attended_at !== undefined)
    return Boolean(before.briefing_attended_at) ===
      Boolean(changes.briefing_attended_at)
      ? null
      : { briefing_attended_at: before.briefing_attended_at ?? null }
  if (changes.archive !== undefined)
    return Boolean(before.archived_at) === changes.archive
      ? null
      : { archive: !changes.archive }
  // Moving into or out of submitted has its own confirm step.
  if (changes.stage && (changes.stage === "submitted") === (before.stage === "submitted")) {
    const status = before.status ?? before.stage
    if (status !== (changes.status ?? changes.stage)) return { stage: before.stage, status }
  }
  return null
}
/** `status` is the name of the status the bid moved to. */
export function workspaceMutationMessage(changes: BidPatch, status?: string) {
  if (changes.briefing_attended_at !== undefined)
    return changes.briefing_attended_at
      ? "Briefing marked attended"
      : "Briefing no longer marked attended"
  if (changes.archive !== undefined)
    return changes.archive ? "Bid archived" : "Restored to workspace"
  if (changes.acknowledge_deadline) return "Deadline change acknowledged"
  if (changes.stage)
    return changes.submitted_at !== undefined
      ? "Submission recorded"
      : status
        ? `Moved to ${status}`
        : "Bid moved"
  if ("outcome" in changes)
    return changes.outcome
      ? `Recorded as ${OUTCOME_LABELS[changes.outcome].toLowerCase()}`
      : "Bid reopened"
  return "Bid updated"
}
