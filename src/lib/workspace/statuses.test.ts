import assert from "node:assert/strict"
import { test } from "node:test"
import { bidLook, bidStatus, canRemoveStatus, DEFAULT_BID_STATUSES, DEFAULT_TODO_STATUSES, readStatuses, replacementFor, sortStatuses, statusProblems, statusSchemas, storedTodoStatus, todoStatus, type BidStatus } from "./statuses"

const find = (id: string) => DEFAULT_BID_STATUSES.find((status) => status.id === id)!
const without = (...ids: string[]) => DEFAULT_BID_STATUSES.filter((status) => !ids.includes(status.id))

test("a bid shows its own status, else its stage's, even after the status is gone", () => {
  const pricing: BidStatus = { id: "s-1", label: "Pricing", color: "red", group: "preparing" }
  const list = [...DEFAULT_BID_STATUSES, pricing]
  assert.equal(bidStatus({ stage: "preparing", status: "s-1" }, list).label, "Pricing")
  assert.equal(bidStatus({ stage: "preparing", status: null }, list).label, "Preparing")
  assert.equal(bidStatus({ stage: "preparing", status: "s-1" }, DEFAULT_BID_STATUSES).label, "Preparing")
  assert.equal(bidStatus({ stage: "reviewing" }, without("reviewing")).label, "Reviewing")
})

test("a tender row shows the workspace's own name for the stage, or how the bid ended", () => {
  const list: BidStatus[] = DEFAULT_BID_STATUSES.map((status) => (status.id === "preparing" ? { ...status, label: "Pricing", color: "red" } : status))
  assert.deepEqual(bidLook({ stage: "saved", status: null, outcome: null }, list), { label: "Saved", color: "gray" })
  assert.deepEqual(bidLook({ stage: "preparing", status: null, outcome: null }, list), { label: "Pricing", color: "red" })
  assert.deepEqual(bidLook({ stage: "submitted", status: null, outcome: "won" }, list), { label: "Won", color: "green" })
})

test("a to-do without a status is To do, or Done once it is completed", () => {
  assert.equal(todoStatus({ status: null, completed_at: null }, DEFAULT_TODO_STATUSES).id, "todo")
  assert.equal(todoStatus({ status: null, completed_at: "2026-12-14" }, DEFAULT_TODO_STATUSES).id, "done")
  assert.equal(todoStatus({ status: "gone", completed_at: null }, DEFAULT_TODO_STATUSES).id, "todo")
  assert.deepEqual(DEFAULT_TODO_STATUSES.map(storedTodoStatus), [null, "in-progress", "waiting", "blocked", null])
})

test("Saved, Submitted, To do and Done always stay, and so does one status in between", () => {
  assert.equal(canRemoveStatus("bid", DEFAULT_BID_STATUSES, find("saved")), false)
  assert.equal(canRemoveStatus("bid", DEFAULT_BID_STATUSES, find("submitted")), false)
  assert.equal(canRemoveStatus("bid", DEFAULT_BID_STATUSES, find("ready")), true)
  assert.equal(canRemoveStatus("bid", without("reviewing", "ready"), find("preparing")), false)
  assert.equal(canRemoveStatus("todo", DEFAULT_TODO_STATUSES, DEFAULT_TODO_STATUSES[1]), true)
})

test("what sits on a removed status goes to the first one left in its part", () => {
  assert.equal(replacementFor("bid", DEFAULT_BID_STATUSES, find("reviewing"))?.id, "preparing")
  assert.equal(replacementFor("bid", without("reviewing"), find("ready"))?.id, "preparing")
  const onlyOne = DEFAULT_TODO_STATUSES.filter((status) => ["todo", "waiting", "done"].includes(status.id))
  assert.equal(replacementFor("todo", onlyOne, onlyOne[1])?.id, "todo")
})

test("new statuses are listed with their part", () => {
  const award: BidStatus = { id: "s-2", label: "Awaiting award", color: "teal", group: "submitted" }
  const pricing: BidStatus = { id: "s-1", label: "Pricing", color: "red", group: "preparing" }
  assert.deepEqual(sortStatuses("bid", [award, ...DEFAULT_BID_STATUSES, pricing]).map((status) => status.id), ["saved", "reviewing", "preparing", "ready", "s-1", "s-2", "submitted"])
})

test("names are needed and can't repeat", () => {
  const rows = DEFAULT_BID_STATUSES.map((status) => (status.id === "ready" ? { ...status, label: " saved " } : status.id === "reviewing" ? { ...status, label: " " } : status))
  assert.deepEqual(statusProblems(rows), { ready: "Another status has this name.", reviewing: "Give this status a name." })
  assert.equal(statusSchemas.bid.safeParse(rows).success, false)
})

test("a list that can't be read falls back to the built-in one", () => {
  const read = readStatuses([{ kind: "bid", statuses: [{ nonsense: true }], version: 4 }, { kind: "todo", statuses: DEFAULT_TODO_STATUSES.slice(0, 1).concat(DEFAULT_TODO_STATUSES.slice(-1)), version: 2 }])
  assert.deepEqual(read.bid, { statuses: DEFAULT_BID_STATUSES, version: 0 })
  assert.deepEqual([read.todo.version, read.todo.statuses.map((status) => status.id)], [2, ["todo", "done"]])
})
