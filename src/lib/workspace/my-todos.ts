import { normalizeTenderTitle } from "@/lib/tenders/presentation"
import { todoStatus, type TodoStatus } from "./statuses"
import { addDays, sastToday } from "./todo-dates"

/** One row of the To-dos tab: a to-do with the bid it belongs to. */
export type MyTodo = {
  id: string
  bid_id: string
  label: string
  due_on: string | null
  assignee_id: string | null
  status: string | null
  completed_at: string | null
  bid_title: string | null
  tender_no: string | null
  closing_at: string | null
}
/** "mine" is what I have, plus what nobody has on bids I'm on. In a workspace of one it is everything. */
export type TodoScope = "mine" | "all"
export type TodoState = "open" | "done"
/** `mine` is how many open to-dos are mine, whatever the list shows. `total` counts past the limit. */
export type MyTodos = { solo: boolean; mine: number; total: number; items: MyTodo[] }
export const MY_TODOS_LIMIT = 200

export const bidName = (todo: Pick<MyTodo, "bid_title" | "tender_no">) => normalizeTenderTitle(todo.bid_title) || todo.tender_no || "Saved tender"

export const TODO_GROUPINGS = ["due", "status", "tender"] as const
export type TodoGrouping = (typeof TODO_GROUPINGS)[number]
export type MyTodoGroup = { key: string; label: string; items: MyTodo[]; status?: TodoStatus }

/** The last day (Sunday) of the SAST calendar week that holds `today`. */
export function endOfSastWeek(today: string) {
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay()
  return addDays(today, (7 - weekday) % 7)
}

const last = (a: string | null, b: string | null) => (a === b ? 0 : !a ? 1 : !b ? -1 : a.localeCompare(b))
/** Soonest due first, then the bid that closes first, so a row keeps its place when its status changes. */
export const byDue = (a: MyTodo, b: MyTodo) => last(a.due_on, b.due_on) || last(a.closing_at, b.closing_at) || a.label.localeCompare(b.label) || a.id.localeCompare(b.id)
/** Last finished first. One just reopened leads, where it can still be seen. */
export const byCompleted = (a: MyTodo, b: MyTodo) => (a.completed_at === b.completed_at ? byDue(a, b) : !a.completed_at ? -1 : !b.completed_at ? 1 : b.completed_at.localeCompare(a.completed_at))

/**
 * Overdue, Today, This week (to Sunday), Later and No date, worked out in
 * Africa/Johannesburg. Empty groups are left out; order within a group is kept.
 */
function byDay(items: MyTodo[], now: number | Date): MyTodoGroup[] {
  const today = sastToday(now)
  const weekEnd = endOfSastWeek(today)
  const groups: MyTodoGroup[] = [
    { key: "overdue", label: "Overdue", items: [] },
    { key: "today", label: "Today", items: [] },
    { key: "week", label: "This week", items: [] },
    { key: "later", label: "Later", items: [] },
    { key: "none", label: "No date", items: [] }
  ]
  for (const item of items) {
    const due = item.due_on
    groups[!due ? 4 : due < today ? 0 : due === today ? 1 : due <= weekEnd ? 2 : 3].items.push(item)
  }
  return groups
}

export function groupMyTodos(items: MyTodo[], by: TodoGrouping, statuses: TodoStatus[], now: number | Date = Date.now()): MyTodoGroup[] {
  if (by === "status") {
    const groups: MyTodoGroup[] = statuses.map((status) => ({ key: status.id, label: status.label, status, items: [] }))
    for (const item of items) groups.find((group) => group.key === todoStatus(item, statuses).id)?.items.push(item)
    return groups.filter((group) => group.items.length)
  }
  if (by === "tender") {
    const groups = new Map<string, MyTodoGroup>()
    for (const item of items) {
      const group = groups.get(item.bid_id) ?? { key: item.bid_id, label: bidName(item), items: [] }
      group.items.push(item)
      groups.set(item.bid_id, group)
    }
    return [...groups.values()]
  }
  return byDay(items, now).filter((group) => group.items.length)
}

/** Rows whose name or tender holds every word typed, with this status. */
export function filterMyTodos(items: MyTodo[], query: string, status: string, statuses: TodoStatus[]) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  return items.filter((item) => {
    if (status !== "all" && todoStatus(item, statuses).id !== status) return false
    const text = `${item.label} ${bidName(item)} ${item.tender_no ?? ""}`.toLowerCase()
    return words.every((word) => text.includes(word))
  })
}

/** Keeps only well-formed rows from the server, so a bad row can't break the tab. */
export function parseMyTodos(value: unknown): MyTodos | null {
  if (!value || typeof value !== "object") return null
  const { solo, items, mine, total } = value as Record<string, unknown>
  if (typeof solo !== "boolean" || !Array.isArray(items)) return null
  const text = (input: unknown) => (typeof input === "string" ? input : null)
  const rows: MyTodo[] = []
  for (const raw of items.slice(0, MY_TODOS_LIMIT)) {
    if (!raw || typeof raw !== "object") continue
    const row = raw as Record<string, unknown>
    const id = text(row.id)
    const bid = text(row.bid_id)
    const label = text(row.label)
    if (!id || !bid || !label) continue
    const due = text(row.due_on)
    rows.push({
      id,
      bid_id: bid,
      label,
      due_on: due && /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : null,
      assignee_id: text(row.assignee_id),
      status: text(row.status),
      completed_at: text(row.completed_at),
      bid_title: text(row.bid_title),
      tender_no: text(row.tender_no),
      closing_at: text(row.closing_at)
    })
  }
  return { solo, mine: typeof mine === "number" ? mine : rows.length, total: typeof total === "number" ? total : rows.length, items: rows }
}
