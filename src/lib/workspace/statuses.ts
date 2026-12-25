import { z } from "zod"
import { BID_STAGES, OUTCOME_LABELS, type BidOutcome, type BidStage } from "./types"

/** Colours a status can have; each is a pair of theme tokens (status-label.tsx). */
export const STATUS_COLORS = ["gray", "blue", "teal", "amber", "green", "red"] as const
export type StatusColor = (typeof STATUS_COLORS)[number]
export const STATUS_COLOR_LABELS: Record<StatusColor, string> = {
  gray: "Grey",
  blue: "Blue",
  teal: "Teal",
  amber: "Amber",
  green: "Green",
  red: "Red"
}
export type StatusKind = "bid" | "todo"
export type TodoGroup = "todo" | "active" | "done"
/**
 * A status people see. `group` is what the app acts on: the bid's stage, or
 * whether a to-do is waiting, in progress or done. Renaming or adding a status
 * never changes what reminders, submissions and filters do.
 */
export type Status<G extends string = string> = { id: string; label: string; color: StatusColor; group: G }
export type BidStatus = Status<BidStage>
export type TodoStatus = Status<TodoGroup>
/** `version` is 0 while the workspace uses the built-in list. */
export type StatusList<S extends Status = Status> = { statuses: S[]; version: number }
export type WorkspaceStatuses = { bid: StatusList<BidStatus>; todo: StatusList<TodoStatus> }

/** Kept in step with app_private.default_statuses (a test compares them). */
export const DEFAULT_BID_STATUSES: BidStatus[] = [
  { id: "saved", label: "Saved", color: "gray", group: "saved" },
  { id: "reviewing", label: "Reviewing", color: "amber", group: "reviewing" },
  { id: "preparing", label: "Preparing", color: "blue", group: "preparing" },
  { id: "ready", label: "Ready to submit", color: "teal", group: "ready" },
  { id: "submitted", label: "Submitted", color: "green", group: "submitted" }
]
export const DEFAULT_TODO_STATUSES: TodoStatus[] = [
  { id: "todo", label: "To do", color: "gray", group: "todo" },
  { id: "in-progress", label: "In progress", color: "blue", group: "active" },
  { id: "waiting", label: "Waiting", color: "amber", group: "active" },
  { id: "blocked", label: "Blocked", color: "red", group: "active" },
  { id: "done", label: "Done", color: "green", group: "done" }
]
export const DEFAULT_STATUSES: WorkspaceStatuses = {
  bid: { statuses: DEFAULT_BID_STATUSES, version: 0 },
  todo: { statuses: DEFAULT_TODO_STATUSES, version: 0 }
}

/** The parts of the list people see. A new status joins `add`'s group. */
export type StatusSection = { label: string; groups: readonly string[]; add: string }
export const STATUS_SECTIONS: Record<StatusKind, readonly StatusSection[]> = {
  bid: [
    { label: "To start", groups: ["saved"], add: "saved" },
    { label: "In progress", groups: ["reviewing", "preparing", "ready"], add: "preparing" },
    { label: "Submitted", groups: ["submitted"], add: "submitted" }
  ],
  todo: [
    { label: "To start", groups: ["todo"], add: "todo" },
    { label: "In progress", groups: ["active"], add: "active" },
    { label: "Finished", groups: ["done"], add: "done" }
  ]
}
/** These always exist: saving, submitting and ticking off need somewhere to go. */
const FIXED: Record<StatusKind, readonly string[]> = { bid: ["saved", "submitted"], todo: ["todo", "done"] }
export const MAX_STATUSES = 20
export const STATUS_LABEL_LIMIT = 30
export const statusIdPattern = /^[a-z0-9][a-z0-9-]{0,39}$/

const sectionOf = (kind: StatusKind, group: string) =>
  STATUS_SECTIONS[kind].find((section) => section.groups.includes(group)) ?? STATUS_SECTIONS[kind][0]

/** The list in section order, as menus show it and as it is saved. */
export function sortStatuses<S extends Status>(kind: StatusKind, statuses: S[]): S[] {
  return STATUS_SECTIONS[kind].flatMap((section) => statuses.filter((status) => section.groups.includes(status.group)))
}

/** A built-in status that always stays, or the last one in progress for a bid. */
export function canRemoveStatus(kind: StatusKind, statuses: Status[], status: Status) {
  if (FIXED[kind].includes(status.id)) return false
  if (kind === "todo") return true
  const section = sectionOf(kind, status.group)
  return statuses.filter((other) => section.groups.includes(other.group)).length > 1
}

/** Where bids or to-dos go when their status is removed; the same rule as save_workspace_statuses. */
export function replacementFor(kind: StatusKind, statuses: Status[], removed: Status) {
  const left = sortStatuses(kind, statuses).filter((status) => status.id !== removed.id)
  const section = sectionOf(kind, removed.group)
  return left.find((status) => section.groups.includes(status.group)) ?? left.find((status) => status.id === FIXED[kind][0])
}

/** The status a bid shows. A status that was just removed elsewhere falls back to its stage. */
export function bidStatus(bid: { stage: BidStage; status?: string | null }, statuses: BidStatus[]): BidStatus {
  return (
    statuses.find((status) => status.id === (bid.status ?? bid.stage)) ??
    statuses.find((status) => status.group === bid.stage) ??
    DEFAULT_BID_STATUSES.find((status) => status.id === bid.stage)!
  )
}

/** What a status or an outcome looks like. */
export type Look = { label: string; color: StatusColor }
const OUTCOME_COLORS: Record<BidOutcome, StatusColor> = { won: "green", unsuccessful: "red", not_bidding: "gray", withdrawn: "gray" }
export const outcomeLook = (outcome: BidOutcome): Look => ({ label: OUTCOME_LABELS[outcome], color: OUTCOME_COLORS[outcome] })
/** How a bid ended, or the status it is at. */
export function bidLook(bid: { stage: BidStage; status?: string | null; outcome: BidOutcome | null }, statuses: BidStatus[]): Look {
  if (bid.outcome) return outcomeLook(bid.outcome)
  const { label, color } = bidStatus(bid, statuses)
  return { label, color }
}

export function todoStatus(todo: { status?: string | null; completed_at: string | null }, statuses: TodoStatus[]): TodoStatus {
  const fallback = todo.completed_at ? "done" : "todo"
  return (
    statuses.find((status) => status.id === (todo.status ?? fallback)) ??
    statuses.find((status) => status.id === fallback) ??
    DEFAULT_TODO_STATUSES.find((status) => status.id === fallback)!
  )
}
/** What a to-do stores for a status; null for the two built-in ends, as in the database. */
export const storedTodoStatus = (status: TodoStatus) => (status.id === "todo" || status.id === "done" ? null : status.id)

/** What stops a list being saved, by status id. Empty when it's fine. */
export function statusProblems(statuses: Status[]): Record<string, string> {
  const problems: Record<string, string> = {}
  const seen = new Set<string>()
  for (const status of statuses) {
    const label = status.label.trim()
    if (!label) problems[status.id] = "Give this status a name."
    else if (seen.has(label.toLowerCase())) problems[status.id] = "Another status has this name."
    seen.add(label.toLowerCase())
  }
  return problems
}
/** A colour nothing uses yet, so a new status stands apart. */
export function nextStatusColor(statuses: Status[]): StatusColor {
  return STATUS_COLORS.find((color) => !statuses.some((status) => status.color === color)) ?? "gray"
}
export const newStatusId = () => `s-${crypto.randomUUID().slice(0, 13)}`

const statusShape = (groups: readonly [string, ...string[]]) =>
  z
    .array(
      z
        .object({
          id: z.string().regex(statusIdPattern),
          label: z.string().trim().min(1, "Give each status a name.").max(STATUS_LABEL_LIMIT, `Keep names under ${STATUS_LABEL_LIMIT} characters.`),
          color: z.enum(STATUS_COLORS),
          group: z.enum(groups)
        })
        .strict()
    )
    .min(2)
    .max(MAX_STATUSES, `A list can hold ${MAX_STATUSES} statuses.`)
    .refine((list) => Object.keys(statusProblems(list)).length === 0, "Give each status its own name.")
export const statusSchemas = { bid: statusShape(BID_STAGES), todo: statusShape(["todo", "active", "done"]) }

/** The workspace's own lists from the database; anything missing uses the built-in one. */
export function readStatuses(rows: { kind: string; statuses: unknown; version: number }[]): WorkspaceStatuses {
  const list = (kind: StatusKind) => {
    const row = rows.find((candidate) => candidate.kind === kind)
    const parsed = row ? statusSchemas[kind].safeParse(row.statuses) : null
    return parsed?.success ? { statuses: sortStatuses(kind, parsed.data), version: row!.version } : DEFAULT_STATUSES[kind]
  }
  return { bid: list("bid"), todo: list("todo") } as WorkspaceStatuses
}
