import { test } from "node:test"
import assert from "node:assert/strict"
import { TodoList, type Todo, type TodoApi, type TodoResult } from "./todos"

const BID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
const row = (id: string, label: string, position: number, done = false): Todo => ({
  id, bid_id: BID, label, position, completed_at: done ? "2026-12-11T10:00:00Z" : null, status: null,
  assignee_id: null, due_on: null, created_at: "2026-12-11T09:00:00Z", updated_at: "2026-12-11T09:00:00Z"
})
type Call = { kind: string; id: string; value?: string | boolean; resolve: (result: TodoResult) => void }
/** A server that answers only when the test says so. */
function server() {
  const calls: Call[] = []
  const wait = (kind: string, id: string, value?: string | boolean) =>
    new Promise<TodoResult>((resolve) => calls.push({ kind, id, value, resolve }))
  const api: TodoApi = {
    add: (id, label) => wait("add", id, label),
    rename: (id, label) => wait("rename", id, label),
    setDone: (id, done) => wait("done", id, done),
    setStatus: (id, status) => wait("status", id, status),
    assign: (id, assignee) => wait("assign", id, assignee ?? "none"),
    setDue: (id, due) => wait("due", id, due ?? "none"),
    remove: (id) => wait("remove", id)
  }
  return { api, calls }
}
const tick = () => new Promise((resolve) => setTimeout(resolve, 0))
let counter = 0
const ids = () => `00000000-0000-4000-8000-${String(++counter).padStart(12, "0")}`
const labels = (list: TodoList) => list.getSnapshot().items.map((todo) => todo.label)

test("an added to-do shows at once and is replaced by the saved row", async () => {
  const { api, calls } = server()
  const list = new TodoList(api, BID, [row("a", "First", 0)], ids)
  assert.equal(list.add("  Second  "), true)
  assert.deepEqual(labels(list), ["First", "Second"])
  assert.equal(list.getSnapshot().saving, true)
  await tick()
  assert.equal(calls[0].kind, "add")
  assert.equal(calls[0].value, "Second")
  calls[0].resolve({ ok: true, todo: row(calls[0].id, "Second", 1) })
  await list.settle()
  assert.deepEqual(labels(list), ["First", "Second"])
  assert.equal(list.getSnapshot().saving, false)
  assert.equal(list.getSnapshot().error, null)
  assert.equal(list.add("   "), false)
})

test("a failed save puts the to-do back and keeps other changes", async () => {
  const { api, calls } = server()
  const list = new TodoList(api, BID, [row("a", "First", 0), row("b", "Second", 1)], ids)
  list.setDone("a", true)
  list.remove("b")
  assert.equal(list.getSnapshot().items[0].completed_at !== null, true)
  assert.deepEqual(labels(list), ["First"])
  await tick()
  calls.find((call) => call.kind === "remove")!.resolve({ ok: false, code: "unavailable", message: "" })
  calls.find((call) => call.kind === "done")!.resolve({ ok: true, todo: row("a", "First", 0, true) })
  assert.equal(await list.settle(), false)
  assert.deepEqual(labels(list), ["First", "Second"])
  assert.equal(list.getSnapshot().items[0].completed_at !== null, true)
  assert.match(list.getSnapshot().error!, /back in the list/)
  // The next change clears the message.
  list.setDone("a", false)
  assert.equal(list.getSnapshot().error, null)
})

test("a status shows at once, and ticking off clears it", async () => {
  const { api, calls } = server()
  const list = new TodoList(api, BID, [row("a", "First", 0)], ids)
  const shown = () => { const [todo] = list.getSnapshot().items; return [todo.status, Boolean(todo.completed_at)] }
  list.setStatus("a", { id: "blocked", label: "Blocked", color: "red", group: "active" })
  assert.deepEqual(shown(), ["blocked", false])
  await tick()
  assert.deepEqual([calls[0].kind, calls[0].value], ["status", "blocked"])
  calls[0].resolve({ ok: true, todo: { ...row("a", "First", 0), status: "blocked" } })
  await list.settle()
  list.setDone("a", true)
  assert.deepEqual(shown(), [null, true])
  await tick()
  calls[1].resolve({ ok: false, code: "unavailable", message: "" })
  await list.settle()
  assert.deepEqual(shown(), ["blocked", false])
})

test("changes to one to-do save in order, and a failure drops the ones after it", async () => {
  const { api, calls } = server()
  const list = new TodoList(api, BID, [], ids)
  list.add("Draft")
  const id = list.getSnapshot().items[0].id
  list.setDone(id, true)
  await tick()
  assert.equal(calls.length, 1, "the tick waits for the add")
  calls[0].resolve({ ok: false, code: "limit", message: "A bid can hold 50 to-dos. Remove one to add another." })
  await list.settle()
  assert.equal(calls.length, 1, "the tick is dropped with the failed add")
  assert.deepEqual(labels(list), [])
  assert.match(list.getSnapshot().error!, /50 to-dos/)
})

test("typed names save on commit, and an empty name puts the old one back", async () => {
  const { api, calls } = server()
  const list = new TodoList(api, BID, [row("a", "First", 0)], ids)
  list.draft("a", "")
  assert.deepEqual(labels(list), [""])
  assert.equal(list.getSnapshot().dirty, true)
  list.commit("a")
  assert.deepEqual(labels(list), ["First"])
  assert.equal(calls.length, 0)
  list.draft("a", "First")
  list.commit("a")
  assert.equal(calls.length, 0, "an unchanged name doesn't save")
  list.draft("a", "Renamed ")
  // Leaving the bid saves what was typed.
  const settled = list.settle()
  await tick()
  assert.equal(calls[0].kind, "rename")
  assert.equal(calls[0].value, "Renamed")
  calls[0].resolve({ ok: true, todo: row("a", "Renamed", 0) })
  assert.equal(await settled, true)
  assert.deepEqual(labels(list), ["Renamed"])
  assert.equal(list.getSnapshot().dirty, false)
})

test("a fresh read waits until nothing is saving, and a removed to-do disappears", async () => {
  const { api, calls } = server()
  const list = new TodoList(api, BID, [row("a", "First", 0)], ids)
  list.draft("a", "Typing")
  assert.equal(list.load([row("a", "Someone else", 0), row("c", "Theirs", 1)]), false)
  list.commit("a")
  await tick()
  calls[0].resolve({ ok: false, code: "gone", message: "" })
  await list.settle()
  assert.deepEqual(labels(list), [])
  assert.match(list.getSnapshot().error!, /removed this to-do/)
  assert.equal(list.load([row("c", "Theirs", 1), row("d", "Early", 0)]), true)
  assert.deepEqual(labels(list), ["Early", "Theirs"])
})

test("a read that began before a save can't undo it", async () => {
  const { api, calls } = server()
  const list = new TodoList(api, BID, [row("a", "First", 0)], ids)
  const token = list.readToken()
  list.setDone("a", true)
  await tick()
  calls[0].resolve({ ok: true, todo: row("a", "First", 0, true) })
  await list.settle()
  assert.equal(list.load([row("a", "First", 0)], token), false)
  assert.equal(list.getSnapshot().items[0].completed_at !== null, true)
  assert.equal(list.load([row("a", "First", 0, true)], list.readToken()), true)
})

test("an assignee and a due date show at once, and a refused assignee is put back", async () => {
  const { api, calls } = server()
  const list = new TodoList(api, BID, [row("a", "First", 0)], ids)
  list.assign("a", "cccccccc-cccc-4ccc-8ccc-cccccccccccc")
  list.setDue("a", "2026-12-20")
  list.setDue("a", "20 Dec")
  assert.equal(list.getSnapshot().items[0].assignee_id, "cccccccc-cccc-4ccc-8ccc-cccccccccccc")
  assert.equal(list.getSnapshot().items[0].due_on, "2026-12-20")
  await tick()
  assert.equal(calls.length, 1, "changes to one to-do wait for each other")
  calls[0].resolve({ ok: false, code: "invalid", message: "Choose someone in this workspace." })
  await list.settle()
  assert.equal(calls.length, 1, "the due date depended on the refused change and was dropped")
  assert.equal(list.getSnapshot().items[0].assignee_id, null)
  assert.equal(list.getSnapshot().items[0].due_on, null)
  assert.equal(list.getSnapshot().error, "Choose someone in this workspace.")
})

test("the 50th to-do is the last one the list accepts", () => {
  const { api } = server()
  const list = new TodoList(api, BID, Array.from({ length: 49 }, (_, i) => row(`r${i}`, `Item ${i}`, i)), ids)
  assert.equal(list.add("Fiftieth"), true)
  assert.equal(list.add("Fifty-first"), false)
  assert.equal(list.getSnapshot().items.length, 50)
})

test("a thrown request counts as a failed save", async () => {
  const list = new TodoList({
    add: async () => { throw new Error("offline") },
    rename: async () => { throw new Error("offline") },
    setDone: async () => { throw new Error("offline") },
    setStatus: async () => { throw new Error("offline") },
    remove: async () => { throw new Error("offline") },
    assign: async () => { throw new Error("offline") },
    setDue: async () => { throw new Error("offline") }
  }, BID, [], ids)
  list.add("Offline")
  assert.equal(await list.settle(), false)
  assert.deepEqual(labels(list), [])
  assert.match(list.getSnapshot().error!, /could not be added/)
})

test("undo puts a removed to-do back with its date, person and tick", async () => {
  const { api, calls } = server()
  const removed = { ...row("a", "Price the steel", 0, true), due_on: "2026-12-14", assignee_id: "person-1" }
  const list = new TodoList(api, BID, [removed], ids)
  list.remove("a")
  assert.deepEqual(labels(list), [])
  assert.equal(list.restore(removed), true)
  const back = list.getSnapshot().items[0]
  assert.equal(back.label, "Price the steel")
  assert.equal(back.due_on, "2026-12-14")
  assert.equal(back.assignee_id, "person-1")
  assert.notEqual(back.completed_at, null)
  assert.notEqual(back.id, "a")
  await tick()
  calls.find((call) => call.kind === "remove")!.resolve({ ok: true, todo: null })
  for (const kind of ["add", "due", "assign", "done"]) {
    while (!calls.some((call) => call.kind === kind)) await tick()
    const call = calls.find((entry) => entry.kind === kind)!
    call.resolve({ ok: true, todo: { ...back, id: call.id } })
  }
  assert.equal(await list.settle(), true)
  assert.deepEqual(labels(list), ["Price the steel"])
})

test("undo before a failed delete leaves one copy", async () => {
  const { api, calls } = server()
  const removed = row("a", "Price the steel", 0)
  const list = new TodoList(api, BID, [removed], ids)
  list.remove("a")
  assert.equal(list.restore(removed), true)
  await tick()
  assert.equal(calls.some((call) => call.kind === "add"), false)
  calls.find((call) => call.kind === "remove")!.resolve({ ok: false, code: "unavailable", message: "" })
  assert.equal(await list.settle(), false)
  assert.equal(calls.some((call) => call.kind === "add"), false)
  assert.deepEqual(labels(list), ["Price the steel"])
})

test("a to-do that couldn't be added hands its name back", async () => {
  const { api, calls } = server()
  const list = new TodoList(api, BID, [], ids)
  const back: string[] = []
  list.add(" Keep me ", (label) => back.push(label))
  list.add("Saved", (label) => back.push(label))
  await tick()
  calls[0].resolve({ ok: false, code: "unavailable", message: "" })
  calls[1].resolve({ ok: true, todo: row(calls[1].id, "Saved", 0) })
  await list.settle()
  await tick()
  assert.deepEqual(back, ["Keep me"])
  assert.deepEqual(labels(list), ["Saved"])
  assert.match(list.getSnapshot().error!, /“Keep me”/)
})
