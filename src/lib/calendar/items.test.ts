import assert from "node:assert/strict"
import test from "node:test"
import { agendaParts, bidItems, defaultItems, FILTER_DEFAULTS, filterItems, inOrder, isLate, itemSummary, quoteItems, todoItems, weekHours, withTodoDay, withTodoDone, type CalendarBid, type CalendarQuote, type CalendarTodo } from "./items"

const bid = (id: string, changes: Partial<CalendarBid> = {}): CalendarBid => ({
  id,
  stage: "preparing",
  title: `Bid ${id}`,
  buyer: "City of Cape Town",
  closing_at: null,
  briefing_datetime: null,
  compulsory_briefing: null,
  briefing_venue: null,
  assignees: [],
  next_action: null,
  next_action_due_at: null,
  ...changes
})
const range = { from: "2026-12-14", to: "2026-12-21" }

test("puts dates on the South African day and clock, inside the range only", () => {
  const items = bidItems(
    [
      // 00:30 on the 14th in South Africa is still the 13th in UTC.
      bid("early", { closing_at: "2026-12-13T22:30:00+00:00" }),
      bid("before", { closing_at: "2026-12-13T21:30:00+00:00" }),
      bid("last", { closing_at: "2026-12-20T21:59:00+00:00" }),
      bid("after", { closing_at: "2026-12-20T22:00:00+00:00" }),
      bid("none")
    ],
    range
  )
  assert.deepEqual(items.map((item) => [item.id, item.day, item.time]), [
    ["closing:early", "2026-12-14", "00:30"],
    ["closing:last", "2026-12-20", "23:59"]
  ])
})

test("shows a bid's closing and briefing apart, with the venue and a compulsory flag on the briefing only", () => {
  const [briefing, closing] = bidItems(
    [bid("a", { closing_at: "2026-12-18T09:00:00Z", briefing_datetime: "2026-12-15T08:00:00Z", compulsory_briefing: true, briefing_venue: " Room 1,  Civic Centre " })],
    range
  ).sort(inOrder)
  assert.equal(briefing.kind, "briefing")
  assert.equal(briefing.compulsory, true)
  assert.equal(briefing.venue, "Room 1, Civic Centre")
  assert.equal(closing.compulsory, false)
  assert.equal(closing.venue, null)
  assert.equal(itemSummary(briefing), "Compulsory briefing 10:00, Bid a, Room 1, Civic Centre")
  assert.equal(itemSummary(closing), "Closes 11:00, Bid a")
})

test("ignores a venue that says there is none, and marks saved bids", () => {
  const [item] = bidItems([bid("a", { stage: "saved", briefing_datetime: "2026-12-15T08:00:00Z", briefing_venue: "N/A" })], range)
  assert.equal(item.venue, null)
  assert.equal(item.saved, true)
})

const on = (...days: string[]) => bidItems(days.map((day, index) => bid(String(index), { closing_at: `${day}T09:00:00Z` })), { from: "2026-12-01", to: "2027-03-01" })
const agenda = (from: string) => ({ from, to: "2027-03-01" })
const outline = (parts: ReturnType<typeof agendaParts>) => parts.map((part) => (part.type === "day" ? part.day : `until ${part.until}`))

test("groups the agenda by day and says when an empty stretch ends", () => {
  assert.deepEqual(outline(agendaParts(on("2026-12-14", "2026-12-14", "2026-12-16", "2027-01-05"), agenda("2026-12-14"), "2026-12-14", false)), [
    "2026-12-14",
    "2026-12-16",
    "until 2027-01-05",
    "2027-01-05"
  ])
})

test("always says so when today is empty, but skips a short gap elsewhere", () => {
  assert.deepEqual(outline(agendaParts(on("2026-12-15"), agenda("2026-12-14"), "2026-12-14", false)), ["until 2026-12-15", "2026-12-15"])
  assert.deepEqual(outline(agendaParts(on("2027-02-03"), agenda("2027-02-01"), "2026-12-14", false)), ["2027-02-03"])
  assert.deepEqual(agendaParts([], agenda("2026-12-14"), "2026-12-14", false), [])
})

const todo = (id: string, changes: Partial<CalendarTodo> = {}): CalendarTodo => ({ id, bid_id: "a", label: `To-do ${id}`, due_on: "2026-12-15", completed_at: null, assignee_id: null, ...changes })

test("shows due to-dos on these bids only, after the day's timed dates and finished ones last", () => {
  const bids = [bid("a", { closing_at: "2026-12-15T09:00:00Z" })]
  const items = [
    ...todoItems([todo("done", { completed_at: "2026-12-14T08:00:00Z" }), todo("open"), todo("undated", { due_on: null }), todo("gone", { bid_id: "archived" }), todo("later", { due_on: "2026-12-21" })], bids, range),
    ...bidItems(bids, range)
  ].sort(inOrder)
  assert.deepEqual(items.map((item) => item.id), ["closing:a", "todo:open", "todo:done"])
  assert.equal(items[1].about, "Bid a")
})

test("mine is my bids' dates and the to-dos given to me; finished to-dos stay out until asked for", () => {
  const bids = [bid("a", { closing_at: "2026-12-15T09:00:00Z", assignees: ["me", "you"] }), bid("b", { closing_at: "2026-12-16T09:00:00Z", assignees: ["you"] })]
  const items = [...bidItems(bids, range), ...todoItems([todo("mine", { assignee_id: "me" }), todo("yours", { assignee_id: "you" }), todo("nobody"), todo("finished", { assignee_id: "me", completed_at: "2026-12-14T08:00:00Z" })], bids, range)]
  const ids = (mine: string | null, done: boolean) => filterItems(items, { show: FILTER_DEFAULTS, mine, done }).map((item) => item.id)
  assert.deepEqual(ids("me", false), ["closing:a", "todo:mine"])
  assert.deepEqual(ids("me", true), ["closing:a", "todo:mine", "todo:finished"])
  assert.equal(ids(null, false).length, 5)
})

test("a to-do is late from the day after it was due, until it is done", () => {
  const items = todoItems([todo("a")], [bid("a")], range)
  assert.equal(isLate(items[0], "2026-12-15"), false)
  assert.equal(isLate(items[0], "2026-12-16"), true)
  assert.equal(isLate(withTodoDone(items, "a", true)[0], "2026-12-16"), false)
})

test("a public holiday has its own day but doesn't end an empty stretch", () => {
  const items = on("2026-12-18", "2027-01-05")
  assert.deepEqual(outline(agendaParts(items, { from: "2026-12-14", to: "2027-01-08" }, "2026-12-14", true)), [
    "until 2026-12-18",
    "2026-12-16",
    "2026-12-18",
    "until 2027-01-05",
    "2026-12-25",
    "2026-12-26",
    "2027-01-01",
    "2027-01-05"
  ])
  const [, day] = agendaParts(on("2026-12-16"), { from: "2026-12-15", to: "2026-12-20" }, "2026-12-15", true)
  assert.deepEqual(day.type === "day" && [day.holiday, day.items.length], ["Day of Reconciliation", 1])
})

test("next steps fall on their South African day and open their bid", () => {
  const [item, ...rest] = bidItems([bid("a", { next_action: "Phone the buyer", next_action_due_at: "2026-12-14T22:30:00Z" }), bid("b", { next_action_due_at: "2026-12-20T22:30:00Z" })], range)
  assert.deepEqual([item.kind, item.day, item.title, item.about, item.time], ["next", "2026-12-15", "Phone the buyer", "Bid a", null])
  assert.equal(rest.length, 0)
})

const quote = (changes: Partial<CalendarQuote> = {}): CalendarQuote => ({ id: "q", number: 110958, revision: 1, subject: "SCM/101/2026", client_name: "City of Cape Town", valid_until: "2026-12-17", workspace_bid_id: null, ...changes })

test("a quote shows on its last valid day, opens itself, and is its bid's people's", () => {
  const bids = [bid("a", { assignees: ["me"] })]
  const items = quoteItems([quote(), quote({ id: "linked", workspace_bid_id: "a", revision: 2 }), quote({ id: "later", valid_until: "2026-12-21" }), quote({ id: "open", valid_until: null })], bids, range)
  assert.deepEqual(items.map((item) => [item.id, item.title, item.quoteId, item.bidId, item.people]), [
    ["quote:q", "Quote 110958 for City of Cape Town", "q", null, []],
    ["quote:linked", "Quote 110958 Rev 2 for City of Cape Town", "linked", null, ["me"]]
  ])
})

test("each kind can be shown or hidden; quotes and next steps start hidden", () => {
  const bids = [bid("a", { closing_at: "2026-12-15T09:00:00Z", briefing_datetime: "2026-12-14T08:00:00Z", next_action_due_at: "2026-12-14T08:00:00Z" })]
  const items = [...bidItems(bids, range), ...quoteItems([quote()], bids, range)].sort(inOrder)
  const kinds = (show: Partial<typeof FILTER_DEFAULTS>) => filterItems(items, { show: { ...FILTER_DEFAULTS, ...show }, mine: null, done: false }).map((item) => item.kind)
  assert.deepEqual(kinds({}), ["briefing", "closing"])
  assert.deepEqual(kinds({ closing: false, quote: true, next: true }), ["briefing", "next", "quote"])
})

test("a week shows the working day, and longer only when something falls outside it", () => {
  assert.deepEqual(weekHours([]), { from: 8, to: 17 })
  assert.deepEqual(weekHours(bidItems([bid("a", { closing_at: "2026-12-15T21:59:00Z", briefing_datetime: "2026-12-15T04:30:00Z" })], range)), { from: 6, to: 24 })
})

test("moving a to-do changes its day only, and keeps the days in order", () => {
  const bids = [bid("a", { closing_at: "2026-12-16T09:00:00Z" })]
  const items = [...todoItems([todo("a"), todo("b")], bids, range), ...bidItems(bids, range)].sort(inOrder)
  assert.deepEqual(withTodoDay(items, "a", "2026-12-17").map((item) => [item.id, item.day]), [
    ["todo:b", "2026-12-15"],
    ["closing:a", "2026-12-16"],
    ["todo:a", "2026-12-17"]
  ])
})

test("lists outside the calendar get closings, briefings and open to-dos, whoever they belong to", () => {
  const bids = [bid("a", { closing_at: "2026-12-16T09:00:00Z", briefing_datetime: "2026-12-15T08:00:00Z", next_action: "Call", next_action_due_at: "2026-12-17T08:00:00Z" })]
  const items = [...bidItems(bids, range), ...todoItems([todo("open", { assignee_id: "you" }), todo("done", { completed_at: "2026-12-14T08:00:00Z" })], bids, range)].sort(inOrder)
  assert.deepEqual(defaultItems(items).map((item) => item.id), ["briefing:a", "todo:open", "closing:a"])
})

test("at the same time, a bid being worked on comes before one only saved", () => {
  const closing_at = "2026-12-16T09:00:00Z"
  const items = bidItems([bid("a", { stage: "saved", closing_at }), bid("b", { closing_at })], range).sort(inOrder)
  assert.deepEqual(items.map((item) => item.bidId), ["b", "a"])
})
