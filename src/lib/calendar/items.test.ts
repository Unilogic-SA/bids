import assert from "node:assert/strict"
import test from "node:test"
import { bidItems, byDay, daySummary, inOrder, isLate, kindLabel, listDays, todoItems, withTodoDone, type CalendarBid, type CalendarTodo } from "./items"

const bid = (id: string, changes: Partial<CalendarBid> = {}): CalendarBid => ({
  id,
  stage: "preparing",
  title: `Bid ${id}`,
  buyer: "City of Cape Town",
  closing_at: null,
  briefing_datetime: null,
  compulsory_briefing: null,
  briefing_venue: null,
  ...changes
})
const range = { from: "2026-12-14", to: "2026-12-21" }
const today = "2026-12-15"
const todo = (id: string, changes: Partial<CalendarTodo> = {}): CalendarTodo => ({ id, bid_id: "a", label: `To-do ${id}`, due_on: today, completed_at: null, assignee_id: null, ...changes })
const ids = (items: { id: string }[]) => items.map((item) => item.id)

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
  assert.deepEqual([briefing.kind, briefing.about, briefing.compulsory], ["briefing", "Room 1, Civic Centre", true])
  assert.deepEqual([closing.kind, closing.about, closing.compulsory], ["closing", "City of Cape Town", false])
})

test("a briefing with no real venue names the buyer", () => {
  assert.equal(bidItems([bid("a", { briefing_datetime: "2026-12-15T08:00:00Z", briefing_venue: "N/A" })], range)[0].about, "City of Cape Town")
})

test("at the same time, a bid being worked on comes before one only saved", () => {
  const closing_at = "2026-12-16T09:00:00Z"
  assert.deepEqual(ids(bidItems([bid("a", { stage: "saved", closing_at }), bid("b", { closing_at })], range).sort(inOrder)), ["closing:b", "closing:a"])
})

test("shows dated to-dos on these bids only; a finished one stays for the day it was finished", () => {
  const items = todoItems(
    [
      todo("open"),
      todo("undated", { due_on: null }),
      todo("gone", { bid_id: "archived" }),
      todo("today", { completed_at: "2026-12-15T06:00:00Z" }),
      // 00:30 on the 15th in South Africa.
      todo("early", { completed_at: "2026-12-14T22:30:00Z" }),
      todo("yesterday", { completed_at: "2026-12-14T21:30:00Z" })
    ],
    [bid("a")],
    today
  )
  assert.deepEqual(items.map((item) => [item.id, item.todo?.done]), [["todo:open", false], ["todo:today", true], ["todo:early", true]])
  assert.equal(items[0].about, "Bid a")
})

test("the month counts only what is still to do", () => {
  const items = todoItems([todo("open"), todo("done", { completed_at: "2026-12-15T06:00:00Z" })], [bid("a")], today)
  assert.deepEqual(ids(byDay(items).get(today)!), ["todo:open"])
  assert.equal(byDay(withTodoDone(items, "open", true)).size, 0)
})

test("the list opens on the chosen day even when it is empty, then skips to days with something", () => {
  const items = bidItems([bid("a", { closing_at: "2026-12-18T09:00:00Z" }), bid("b", { closing_at: "2026-12-14T09:00:00Z" })], range)
  assert.deepEqual(listDays(items, { from: "2026-12-16", to: range.to }, today).map((entry) => [entry.day, ids(entry.items)]), [
    ["2026-12-16", []],
    ["2026-12-18", ["closing:a"]]
  ])
})

test("overdue to-dos lead today, latest first, and show on no other day of the list", () => {
  const bids = [bid("a", { closing_at: "2026-12-15T09:00:00Z" })]
  const items = [...todoItems([todo("old", { due_on: "2026-11-02" }), todo("recent", { due_on: "2026-12-12" }), todo("now"), todo("next", { due_on: "2026-12-16" })], bids, today), ...bidItems(bids, range)]
  const from = (day: string) => listDays(items, { from: day, to: range.to }, today).map((entry) => [entry.day, ids(entry.items)])
  assert.deepEqual(from(today), [
    [today, ["todo:recent", "todo:old", "closing:a", "todo:now"]],
    ["2026-12-16", ["todo:next"]]
  ])
  assert.deepEqual(from("2026-12-16"), [["2026-12-16", ["todo:next"]]])
})

test("a to-do is late from the day after it was due, until it is done", () => {
  const items = todoItems([todo("a", { due_on: "2026-12-14" })], [bid("a")], today)
  assert.equal(isLate(items[0], "2026-12-14"), false)
  assert.equal(isLate(items[0], today), true)
  assert.equal(isLate(withTodoDone(items, "a", true)[0], today), false)
  assert.equal(kindLabel(items[0], today, 0), "Overdue, 14 Dec")
})

test("a closing time that has passed says closed", () => {
  const [item] = bidItems([bid("a", { closing_at: "2026-12-15T09:00:00Z" })], range)
  assert.equal(kindLabel(item, today, Date.parse("2026-12-15T08:59:00Z")), "Closing")
  assert.equal(kindLabel(item, today, Date.parse("2026-12-15T09:01:00Z")), "Closed")
})

test("a day of the month reads out its holiday and what is on it", () => {
  const bids = [bid("a", { closing_at: "2026-12-16T09:00:00Z" }), bid("b", { closing_at: "2026-12-16T09:00:00Z" })]
  const items = [...bidItems(bids, range), ...todoItems([todo("a", { due_on: "2026-12-16" })], bids, today)]
  assert.equal(daySummary("2026-12-16", items, today), "Tomorrow 16 December, Day of Reconciliation, 2 closing, 1 to-do")
  assert.equal(daySummary("2026-12-17", [], today), "Thursday 17 December")
})
