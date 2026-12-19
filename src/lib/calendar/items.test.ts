import assert from "node:assert/strict"
import test from "node:test"
import { agendaParts, bidItems, itemSummary, type CalendarBid } from "./items"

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
  )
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
const outline = (parts: ReturnType<typeof agendaParts>) => parts.map((part) => (part.type === "day" ? part.day : `until ${part.until}`))

test("groups the agenda by day and says when an empty stretch ends", () => {
  assert.deepEqual(outline(agendaParts(on("2026-12-14", "2026-12-14", "2026-12-16", "2027-01-05"), "2026-12-14", "2026-12-14")), [
    "2026-12-14",
    "2026-12-16",
    "until 2027-01-05",
    "2027-01-05"
  ])
})

test("always says so when today is empty, but skips a short gap elsewhere", () => {
  assert.deepEqual(outline(agendaParts(on("2026-12-15"), "2026-12-14", "2026-12-14")), ["until 2026-12-15", "2026-12-15"])
  assert.deepEqual(outline(agendaParts(on("2027-02-03"), "2027-02-01", "2026-12-14")), ["2027-02-03"])
  assert.deepEqual(agendaParts([], "2026-12-14", "2026-12-14"), [])
})
