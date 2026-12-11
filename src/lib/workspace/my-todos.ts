import { addDays, sastToday } from "./todo-dates"

/** One open to-do in the "My to-dos" tab, with the bid it belongs to. */
export type MyTodo = {
  id: string
  bid_id: string
  label: string
  due_on: string | null
  assignee_id: string | null
  bid_title: string | null
  tender_no: string | null
  bid_stage: string
  closing_at: string | null
}
export type MyTodos = { solo: boolean; items: MyTodo[] }
export const MY_TODOS_LIMIT = 200

export type MyTodoGroup = { key: "overdue" | "today" | "week" | "later" | "none"; label: string; items: MyTodo[] }

/** The last day (Sunday) of the SAST calendar week that holds `today`. */
export function endOfSastWeek(today: string) {
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay()
  return addDays(today, (7 - weekday) % 7)
}

/**
 * Overdue, Today, This week (to Sunday), Later and No date, worked out in
 * Africa/Johannesburg. Empty groups are left out; order within a group is kept.
 */
export function groupMyTodos(items: MyTodo[], now: number | Date = Date.now()): MyTodoGroup[] {
  const today = sastToday(now)
  const weekEnd = endOfSastWeek(today)
  const groups: MyTodoGroup[] = [
    { key: "overdue", label: "Overdue", items: [] },
    { key: "today", label: "Today", items: [] },
    { key: "week", label: "This week", items: [] },
    { key: "later", label: "Later", items: [] },
    { key: "none", label: "No date", items: [] }
  ]
  const at = (key: MyTodoGroup["key"]) => groups.find((group) => group.key === key)!.items
  for (const item of items) {
    const due = item.due_on
    if (!due) at("none").push(item)
    else if (due < today) at("overdue").push(item)
    else if (due === today) at("today").push(item)
    else if (due <= weekEnd) at("week").push(item)
    else at("later").push(item)
  }
  return groups.filter((group) => group.items.length)
}

/** Keeps only well-formed rows from the server, so a bad row can't break the tab. */
export function parseMyTodos(value: unknown): MyTodos | null {
  if (!value || typeof value !== "object") return null
  const { solo, items } = value as { solo?: unknown; items?: unknown }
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
      bid_title: text(row.bid_title),
      tender_no: text(row.tender_no),
      bid_stage: text(row.bid_stage) ?? "",
      closing_at: text(row.closing_at)
    })
  }
  return { solo, items: rows }
}
