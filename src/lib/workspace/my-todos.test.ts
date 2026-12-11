import assert from "node:assert/strict"
import { test } from "node:test"
import { endOfSastWeek, groupMyTodos, parseMyTodos, type MyTodo } from "./my-todos"

const todo = (id: string, due_on: string | null): MyTodo => ({
  id,
  bid_id: "b",
  label: id,
  due_on,
  assignee_id: null,
  bid_title: "Bid",
  tender_no: null,
  bid_stage: "preparing",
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
  Object.fromEntries(groupMyTodos(items, Date.parse(now)).map((group) => [group.label, group.items.map((item) => item.id)]))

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
  const groups = groupMyTodos([todo("mon", "2026-12-14")], Date.parse("2026-12-13T10:00:00Z"))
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
})
