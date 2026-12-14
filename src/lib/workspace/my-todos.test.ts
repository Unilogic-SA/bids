import assert from "node:assert/strict"
import { test } from "node:test"
import { byCompleted, byDue, endOfSastWeek, filterMyTodos, groupMyTodos, parseMyTodos, type MyTodo } from "./my-todos"
import { DEFAULT_TODO_STATUSES as STATUSES } from "./statuses"

const todo = (id: string, due_on: string | null): MyTodo => ({
  id,
  bid_id: "b",
  label: id,
  due_on,
  assignee_id: null,
  bid_title: "Bid",
  tender_no: null,
  status: null,
  completed_at: null,
  closing_at: null
})
const items = [
  todo("before", "2026-12-10"),
  todo("fri", "2026-12-11"),
  todo("sat", "2026-12-12"),
  todo("sun", "2026-12-13"),
  todo("mon", "2026-12-14"),
  todo("none", null)
]
const shape = (now: string) =>
  Object.fromEntries(groupMyTodos(items, "due", STATUSES, Date.parse(now)).map((group) => [group.label, group.items.map((item) => item.id)]))

test("the week runs to Sunday in SAST", () => {
  assert.equal(endOfSastWeek("2026-12-11"), "2026-12-13")
  assert.equal(endOfSastWeek("2026-12-13"), "2026-12-13")
  assert.equal(endOfSastWeek("2026-12-14"), "2026-12-20")
})

test("23:30 SAST on Friday still counts as Friday", () => {
  assert.deepEqual(shape("2026-12-11T21:30:00Z"), {
    Overdue: ["before"],
    Today: ["fri"],
    "This week": ["sat", "sun"],
    Later: ["mon"],
    "No date": ["none"]
  })
})

test("00:30 SAST on Saturday has moved on a day", () => {
  assert.deepEqual(shape("2026-12-11T22:30:00Z"), {
    Overdue: ["before", "fri"],
    Today: ["sat"],
    "This week": ["sun"],
    Later: ["mon"],
    "No date": ["none"]
  })
})

test("on a Sunday the next day is Later, and empty groups are left out", () => {
  const groups = groupMyTodos([todo("mon", "2026-12-14")], "due", STATUSES, Date.parse("2026-12-13T10:00:00Z"))
  assert.deepEqual(groups.map((group) => group.label), ["Later"])
})

test("rows from the server are checked before they are shown", () => {
  assert.equal(parseMyTodos(null), null)
  assert.equal(parseMyTodos({ items: [] }), null)
  const parsed = parseMyTodos({
    solo: true,
    items: [{ id: "a", bid_id: "b", label: "Ok", due_on: "nonsense" }, { id: "x" }, null]
  })
  assert.equal(parsed?.solo, true)
  assert.deepEqual(parsed?.items.map((item) => [item.id, item.due_on]), [["a", null]])
  assert.deepEqual([parsed?.mine, parsed?.total], [1, 1])
})

test("to-dos group by status in the list's order, and by tender", () => {
  const rows = [{ ...todo("a", null), status: "blocked" }, todo("b", null), { ...todo("c", null), completed_at: "2026-12-10T08:00:00Z" }, { ...todo("d", null), status: "gone" }]
  const shown = (by: "status" | "tender", list: MyTodo[]) => groupMyTodos(list, by, STATUSES).map((group) => [group.label, group.items.map((item) => item.id)])
  assert.deepEqual(shown("status", rows), [["To do", ["b", "d"]], ["Blocked", ["a"]], ["Done", ["c"]]])
  assert.deepEqual(shown("tender", [rows[0], { ...rows[1], bid_id: "x", bid_title: null, tender_no: "T-9" }, rows[3]]), [["Bid", ["a", "d"]], ["T-9", ["b"]]])
})

test("a row keeps its place when its status changes", () => {
  const order = [...items].reverse().sort(byDue).map((item) => item.id)
  assert.deepEqual(order, ["before", "fri", "sat", "sun", "mon", "none"])
  assert.deepEqual(items.map((item) => (item.id === "fri" ? { ...item, completed_at: "2026-12-11T08:00:00Z" } : item)).sort(byDue).map((item) => item.id), order)
  const finished = [{ ...items[0], completed_at: "2026-12-10T08:00:00Z" }, { ...items[1], completed_at: "2026-12-11T08:00:00Z" }, items[2]]
  assert.deepEqual(finished.sort(byCompleted).map((item) => item.id), ["sat", "fri", "before"])
})

test("search looks at the name, the tender and its number", () => {
  const rows = [{ ...todo("Price the BOQ", null), bid_title: "Roads", tender_no: "RFQ-12" }, { ...todo("Site visit", null), bid_title: "Roads", status: "blocked" }]
  const found = (query: string, status = "all") => filterMyTodos(rows, query, status, STATUSES).map((item) => item.label)
  assert.deepEqual(found("roads"), ["Price the BOQ", "Site visit"])
  assert.deepEqual(found("rfq-12 price"), ["Price the BOQ"])
  assert.deepEqual(found("", "blocked"), ["Site visit"])
  assert.deepEqual(found("nothing"), [])
})
