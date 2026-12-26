import assert from "node:assert/strict"
import test from "node:test"
import { bidItems, byDay, daySummary, inOrder, kindLabel, nextAfter, type CalendarBid } from "./items"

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
const range = [{ from: "2026-12-14", to: "2026-12-21" }]
const today = "2026-12-15"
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

test("reads several ranges, one without an end, and shows a date in two of them once", () => {
  const bids = [bid("old", { closing_at: "2026-03-10T09:00:00Z" }), bid("between", { closing_at: "2026-08-10T09:00:00Z" }), bid("both", { closing_at: "2026-10-30T09:00:00Z" }), bid("far", { closing_at: "2028-01-10T09:00:00Z" })]
  const items = bidItems(bids, [{ from: "2026-02-23", to: "2026-04-06" }, { from: "2026-09-28", to: null }, { from: "2026-10-26", to: "2026-11-02" }])
  assert.deepEqual(ids(items), ["closing:old", "closing:both", "closing:far"])
})

test("a day has only its own tenders, in order of time", () => {
  const items = bidItems([bid("late", { closing_at: "2026-12-16T12:00:00Z" }), bid("early", { closing_at: "2026-12-16T09:00:00Z" }), bid("other", { closing_at: "2026-12-18T09:00:00Z" })], range).sort(inOrder)
  assert.deepEqual(ids(byDay(items).get("2026-12-16")!), ["closing:early", "closing:late"])
  assert.equal(byDay(items).has("2026-12-17"), false)
})

test("next is the first date after the day that is still to come", () => {
  const items = bidItems([bid("gone", { closing_at: "2026-12-14T09:00:00Z" }), bid("today", { closing_at: "2026-12-15T09:00:00Z" }), bid("soon", { briefing_datetime: "2026-12-18T09:00:00Z" })], range).sort(inOrder)
  const morning = Date.parse("2026-12-15T08:00:00Z")
  const next = (day: string, now = morning) => nextAfter(items, day, now)?.id
  // From a day that has passed it never points to something already over.
  assert.equal(next("2026-12-13"), "closing:today")
  assert.equal(next("2026-12-13", Date.parse("2026-12-15T10:00:00Z")), "briefing:soon")
  assert.equal(next("2026-12-15"), "briefing:soon")
  assert.equal(next("2026-12-18"), undefined)
})

test("a closing time that has passed says closed", () => {
  const [item] = bidItems([bid("a", { closing_at: "2026-12-15T09:00:00Z" })], range)
  assert.equal(kindLabel(item, Date.parse("2026-12-15T08:59:00Z")), "Closing")
  assert.equal(kindLabel(item, Date.parse("2026-12-15T09:01:00Z")), "Closed")
})

test("a day of the month reads out its holiday and what is on it", () => {
  const items = bidItems([bid("a", { closing_at: "2026-12-16T09:00:00Z" }), bid("b", { closing_at: "2026-12-16T09:00:00Z", briefing_datetime: "2026-12-16T07:00:00Z" })], range)
  assert.equal(daySummary("2026-12-16", items, today), "Tomorrow 16 December, Day of Reconciliation, 2 closing, 1 briefing")
  assert.equal(daySummary("2026-12-17", [], today), "Thursday 17 December")
})
