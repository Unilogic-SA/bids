import type { Look, WorkspaceStatuses } from "./statuses"

/**
 * What the app acts on: closing reminders, submissions and filters. What people
 * see is a status (statuses.ts), and every status belongs to one stage.
 */
export const BID_STAGES = [
  "saved",
  "reviewing",
  "preparing",
  "ready",
  "submitted"
] as const
export type BidStage = (typeof BID_STAGES)[number]
export const BID_OUTCOMES = [
  "won",
  "unsuccessful",
  "not_bidding",
  "withdrawn"
] as const
export type BidOutcome = (typeof BID_OUTCOMES)[number]
export const STAGE_LABELS: Record<BidStage, string> = {
  saved: "Saved",
  reviewing: "Reviewing",
  preparing: "Preparing",
  ready: "Ready to submit",
  submitted: "Submitted"
}
export const OUTCOME_LABELS: Record<BidOutcome, string> = {
  won: "Won",
  unsuccessful: "Unsuccessful",
  not_bidding: "Not bidding",
  withdrawn: "Withdrawn"
}
/** An item of the old checklist array, kept for bids saved before #143. */
export type ChecklistItem = {
  id: string
  label: string
  completed: boolean
  kind?: "compulsory_briefing"
}
export type WorkspaceTender = {
  ocid: string
  tender_no: string | null
  title: string | null
  buyer_name: string | null
  closing_at: string | null
  briefing_datetime: string | null
  compulsory_briefing: boolean | null
  detail_path: string | null
  source_url: string | null
  derived_status?: string | null
}
export type WorkspaceBid = {
  id: string
  company_id: string
  tender_ocid: string
  stage: BidStage
  /** The status shown, or null for the stage's built-in one. */
  status: string | null
  outcome: BidOutcome | null
  notes: string
  next_action: string | null
  next_action_due_at: string | null
  checklist: ChecklistItem[]
  checklist_initialized: boolean
  submitted_at: string | null
  submission_reference: string | null
  tender_snapshot: WorkspaceTender
  acknowledged_closing_at: string | null
  briefing_attended_at: string | null
  archived_at: string | null
  version: number
  created_at: string
  updated_at: string
}
export type WorkspaceEntry = WorkspaceBid & {
  tender: WorkspaceTender
  source_available: boolean
  /** To-dos on the bid, from workspace_bid_todos. */
  todo_total: number
  /** To-dos not yet done. */
  todo_open: number
  /** Earliest due date among open to-dos (YYYY-MM-DD), or null. */
  todo_next_due: string | null
  /** Up to three people with open to-dos, soonest due first. */
  todo_assignees: string[]
  /** People on the bid, first one added first. */
  assignees: string[]
}
export type SavedBid = Pick<
  WorkspaceBid,
  "id" | "tender_ocid" | "stage" | "outcome" | "archived_at" | "version"
> & {
  has_work: boolean
  /** What a tender row shows. Read from the server, so a change made here has none until the next read. */
  look?: Look
}
export type BidPatch = Partial<
  Pick<
    WorkspaceBid,
    | "stage"
    | "status"
    | "outcome"
    | "notes"
    | "submitted_at"
    | "submission_reference"
    | "briefing_attended_at"
  >
> & { archive?: boolean; acknowledge_deadline?: boolean }
export type WorkspaceFilters = {
  q: string
  state: "active" | "completed" | "archived"
  /** A status id, or "all". */
  stage: string
  week: boolean
  /** Only bids this person is on. */
  assignee: string | null
  page: number
}
export type WorkspacePage = {
  items: WorkspaceEntry[]
  total: number
  /** Bids per status id. */
  counts: Record<string, number>
  statuses: WorkspaceStatuses
}
export type MutationResult =
  | { ok: true; bid: WorkspaceBid | null }
  | {
      ok: false
      code: "invalid" | "unavailable" | "conflict" | "unauthorized"
      message: string
      bid?: WorkspaceBid
    }
export type ImportResult = {
  ocid: string
  status: "inserted" | "already_exists" | "unavailable" | "failed"
}
