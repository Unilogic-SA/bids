import { z } from "zod"
import { storedTodoStatus, type TodoStatus } from "./statuses"

/** One to-do on a bid, as stored in public.workspace_bid_todos. */
export type Todo = {
  id: string
  bid_id: string
  label: string
  completed_at: string | null
  /** A status id, or null for To do, and for Done once it is completed. */
  status: string | null
  position: number
  assignee_id: string | null
  due_on: string | null
  created_at: string
  updated_at: string
}
export const TODO_COLUMNS =
  "id,bid_id,label,completed_at,status,position,assignee_id,due_on,created_at,updated_at"
export const TODO_LIMIT = 50
export const todoLabelSchema = z
  .string()
  .trim()
  .min(1, "Enter a to-do name.")
  .max(200, "A to-do name can be up to 200 characters.")
export type TodoResult =
  | { ok: true; todo: Todo | null }
  | {
      ok: false
      code: "invalid" | "limit" | "gone" | "unauthorized" | "unavailable"
      message: string
    }
/** The saves the list makes, one row each. */
export type TodoApi = {
  add: (id: string, label: string) => Promise<TodoResult>
  rename: (id: string, label: string) => Promise<TodoResult>
  setDone: (id: string, done: boolean) => Promise<TodoResult>
  setStatus: (id: string, status: string) => Promise<TodoResult>
  assign: (id: string, assigneeId: string | null) => Promise<TodoResult>
  setDue: (id: string, dueOn: string | null) => Promise<TodoResult>
  remove: (id: string) => Promise<TodoResult>
}
type Op =
  | { kind: "add"; id: string; label: string }
  | { kind: "rename"; id: string; label: string }
  | { kind: "done"; id: string; done: boolean }
  | { kind: "status"; id: string; status: TodoStatus }
  | { kind: "assign"; id: string; assigneeId: string | null }
  | { kind: "due"; id: string; dueOn: string | null }
  | { kind: "remove"; id: string }
export type TodoSnapshot = {
  items: Todo[]
  saving: boolean
  /** True while a change is saving or a name is being typed. */
  dirty: boolean
  /** Set by the last failed save; that change is already undone. */
  error: string | null
  /** This person changed a to-do here, so "Saved" means something. */
}
/** Someone in the workspace who can be given a to-do. */
export type TodoMember = { id: string; name: string; avatarUrl?: string | null }
/** What the bid list shows about a bid's to-dos. */
export type TodoSummary = {
  todo_total: number
  todo_open: number
  todo_next_due: string | null
  todo_assignees: string[]
}
/** Matches workspace_bid_entries, so the list can follow edits made in the panel. */
export function summarizeTodos(items: Todo[]): TodoSummary {
  const open = items.filter((todo) => !todo.completed_at)
  const firstDue = new Map<string, string | null>()
  for (const todo of open) {
    if (!todo.assignee_id) continue
    const due = firstDue.get(todo.assignee_id)
    if (!firstDue.has(todo.assignee_id) || (todo.due_on && (!due || todo.due_on < due)))
      firstDue.set(todo.assignee_id, todo.due_on)
  }
  const dues = open.map((todo) => todo.due_on).filter((due): due is string => Boolean(due)).sort()
  return {
    todo_total: items.length,
    todo_open: open.length,
    todo_next_due: dues[0] ?? null,
    todo_assignees: [...firstDue]
      .sort(([a, x], [b, y]) => (x && y ? x.localeCompare(y) : x ? -1 : y ? 1 : 0) || a.localeCompare(b))
      .slice(0, 3)
      .map(([id]) => id)
  }
}
/** The to-do as it will be once it has this status. */
export function withTodoStatus<T extends Pick<Todo, "status" | "completed_at">>(todo: T, status: TodoStatus): T {
  return { ...todo, status: storedTodoStatus(status), completed_at: status.group === "done" ? todo.completed_at ?? new Date().toISOString() : null }
}
const order = (items: Todo[]) =>
  [...items].sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))
const failure = (op: Op, result: Extract<TodoResult, { ok: false }>) => {
  if (result.code === "limit" || result.code === "invalid" || result.code === "unauthorized")
    return result.message
  if (result.code === "gone")
    return op.kind === "add"
      ? "This bid is no longer available."
      : "Someone else removed this to-do."
  return op.kind === "add"
    ? `“${op.label}” could not be added. Try again.`
    : op.kind === "remove"
      ? "The to-do could not be deleted. It’s back in the list."
      : "Your change could not be saved. The to-do is back as it was."
}

/**
 * A bid's to-dos. Every change shows straight away and saves on its own;
 * changes to one to-do save in order. A failed save is undone and leaves a
 * message. What the server last confirmed is kept apart from changes still
 * saving, so a failure never undoes someone else's or a later change.
 */
export class TodoList {
  private confirmed: Todo[]
  private pending: Op[] = []
  private drafts = new Map<string, string>()
  private queues = new Map<string, Promise<void>>()
  private listeners = new Set<() => void>()
  private failures = 0
  /** Added to-dos the server didn't take. */
  private refused = new Set<string>()
  private error: string | null = null
  private disposed = false
  private revision = 0
  private snapshot: TodoSnapshot
  constructor(
    private api: TodoApi,
    private bidId: string,
    initial: Todo[] = [],
    private makeId: () => string = () => crypto.randomUUID()
  ) {
    this.confirmed = order(initial)
    this.snapshot = this.build()
  }
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }
  getSnapshot = () => this.snapshot
  /** Marks the start of a read; pass it to load so an older read can't undo a newer save. */
  readToken() {
    return this.revision
  }
  /** Replaces the list with a fresh read, unless a change is in progress or happened since the read began. */
  load(rows: Todo[], token = this.revision) {
    if (this.pending.length || this.drafts.size || token !== this.revision) return false
    this.confirmed = order(rows)
    this.emit()
    return true
  }
  /** `onFailed` gets the name back when it couldn't be saved, so nothing typed is lost; `onAdded` runs once it is saved. */
  add(label: string, onFailed?: (label: string) => void, onAdded?: () => void) {
    const parsed = todoLabelSchema.safeParse(label)
    if (!parsed.success || this.snapshot.items.length >= TODO_LIMIT) return false
    const id = this.makeId()
    this.run({ kind: "add", id, label: parsed.data })
    void this.queues.get(id)?.then(() => {
      if (this.disposed) return
      if (this.refused.delete(id)) onFailed?.(parsed.data)
      else onAdded?.()
    })
    return true
  }
  /** Shows a name being typed; nothing saves until commit. */
  draft(id: string, label: string) {
    this.drafts.set(id, label)
    this.emit()
  }
  /** Saves a typed name. An empty or unchanged name puts the old one back. */
  commit(id: string) {
    const label = this.drafts.get(id)
    if (label === undefined) return
    this.drafts.delete(id)
    const current = this.applied().find((todo) => todo.id === id)
    const parsed = todoLabelSchema.safeParse(label)
    if (!current || !parsed.success || parsed.data === current.label) {
      this.emit()
      return
    }
    this.run({ kind: "rename", id, label: parsed.data })
  }
  setDone(id: string, done: boolean) {
    if (this.drafts.has(id)) this.commit(id)
    this.run({ kind: "done", id, done })
  }
  setStatus(id: string, status: TodoStatus) {
    if (this.drafts.has(id)) this.commit(id)
    this.run({ kind: "status", id, status })
  }
  /** One person from the workspace, or null for no one. */
  assign(id: string, assigneeId: string | null) {
    this.run({ kind: "assign", id, assigneeId })
  }
  /** A calendar date as YYYY-MM-DD in SAST, or null to clear it. */
  setDue(id: string, dueOn: string | null) {
    if (dueOn !== null && !/^\d{4}-\d{2}-\d{2}$/.test(dueOn)) return
    this.run({ kind: "due", id, dueOn })
  }
  remove(id: string) {
    this.drafts.delete(id)
    this.run({ kind: "remove", id })
  }
  /**
   * Puts a removed to-do back (Undo), as a new row at the end with the same
   * name, due date, person and status. False when it can't be added.
   */
  restore(todo: Todo, status?: TodoStatus) {
    const parsed = todoLabelSchema.safeParse(todo.label)
    if (!parsed.success || this.snapshot.items.length >= TODO_LIMIT) return false
    const id = this.makeId()
    // Undo before the delete has settled: the copy waits for the delete, and
    // is dropped if the delete failed, so the list never shows the to-do twice.
    const removal = this.pending.some((op) => op.kind === "remove" && op.id === todo.id)
      ? this.queues.get(todo.id)
      : undefined
    if (removal)
      this.queues.set(
        id,
        removal.then(() => {
          if (!this.confirmed.some((row) => row.id === todo.id)) return
          this.pending = this.pending.filter((op) => op.id !== id)
          this.emit()
        })
      )
    this.run({ kind: "add", id, label: parsed.data })
    if (todo.due_on) this.run({ kind: "due", id, dueOn: todo.due_on })
    if (todo.assignee_id) this.run({ kind: "assign", id, assigneeId: todo.assignee_id })
    if (status && storedTodoStatus(status)) this.run({ kind: "status", id, status })
    else if (todo.completed_at) this.run({ kind: "done", id, done: true })
    return true
  }
  /** Saves typed names and waits for every save. False when one failed. */
  async settle() {
    const before = this.failures
    for (const id of [...this.drafts.keys()]) this.commit(id)
    while (this.queues.size) await Promise.all([...this.queues.values()])
    return this.failures === before
  }
  /** Stops writes once the editor or the account goes away. */
  dispose = () => {
    this.disposed = true
  }
  activate() {
    this.disposed = false
  }
  private run(op: Op) {
    if (this.disposed) return
    this.pending.push(op)
    this.revision++
    this.error = null
    this.emit()
    const queue = (this.queues.get(op.id) ?? Promise.resolve()).then(() => this.execute(op))
    this.queues.set(op.id, queue)
    void queue.then(() => {
      if (this.queues.get(op.id) === queue) this.queues.delete(op.id)
    })
  }
  private async execute(op: Op) {
    // An earlier change to this to-do failed, so this one was dropped with it.
    if (!this.pending.includes(op)) return
    let result: TodoResult
    try {
      result =
        op.kind === "add"
          ? await this.api.add(op.id, op.label)
          : op.kind === "rename"
            ? await this.api.rename(op.id, op.label)
            : op.kind === "done"
              ? await this.api.setDone(op.id, op.done)
              : op.kind === "status"
              ? await this.api.setStatus(op.id, op.status.id)
              : op.kind === "assign"
                ? await this.api.assign(op.id, op.assigneeId)
                : op.kind === "due"
                  ? await this.api.setDue(op.id, op.dueOn)
                  : await this.api.remove(op.id)
    } catch {
      result = { ok: false, code: "unavailable", message: "" }
    }
    if (result.ok) {
      const row = result.todo
      if (op.kind === "remove") this.confirmed = this.confirmed.filter((todo) => todo.id !== op.id)
      else if (row && row.bid_id === this.bidId)
        this.confirmed = order([...this.confirmed.filter((todo) => todo.id !== row.id), row])
      this.pending = this.pending.filter((entry) => entry !== op)
    } else {
      this.failures++
      if (op.kind === "add") this.refused.add(op.id)
      this.error = failure(op, result)
      // Later changes to the same to-do depended on this one.
      this.pending = this.pending.filter((entry) => entry.id !== op.id)
      if (result.code === "gone") this.confirmed = this.confirmed.filter((todo) => todo.id !== op.id)
    }
    this.emit()
  }
  private applied() {
    let items = this.confirmed
    for (const op of this.pending) {
      if (op.kind === "add") {
        if (!items.some((todo) => todo.id === op.id)) {
          const now = new Date().toISOString()
          const position = items.reduce((max, todo) => Math.max(max, todo.position + 1), 0)
          items = [...items, {
            id: op.id, bid_id: this.bidId, label: op.label, completed_at: null, status: null, position,
            assignee_id: null, due_on: null, created_at: now, updated_at: now
          }]
        }
      } else if (op.kind === "remove") items = items.filter((todo) => todo.id !== op.id)
      else
        items = items.map((todo) =>
          todo.id !== op.id
            ? todo
            : op.kind === "rename"
              ? { ...todo, label: op.label }
              : op.kind === "assign"
                ? { ...todo, assignee_id: op.assigneeId }
                : op.kind === "due"
                  ? { ...todo, due_on: op.dueOn }
                  : op.kind === "status"
                    ? withTodoStatus(todo, op.status)
                    : { ...todo, status: null, completed_at: op.done ? todo.completed_at ?? new Date().toISOString() : null }
        )
    }
    return items
  }
  private build(): TodoSnapshot {
    const items = this.applied().map((todo) =>
      this.drafts.has(todo.id) ? { ...todo, label: this.drafts.get(todo.id)! } : todo
    )
    return {
      items,
      saving: this.pending.length > 0,
      dirty: this.pending.length > 0 || this.drafts.size > 0,
      error: this.error
    }
  }
  private emit() {
    if (this.disposed) return
    this.snapshot = this.build()
    for (const listener of this.listeners) listener()
  }
}
