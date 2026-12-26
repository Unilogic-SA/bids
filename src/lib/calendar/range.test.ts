import assert from "node:assert/strict"
import test from "node:test"
import { dayHeading, monthStart, monthTitle, readRanges, shownRange, stepMonth, weekStart } from "./range"

test("weeks start on Monday", () => {
  assert.equal(weekStart("2026-12-14"), "2026-12-14")
  assert.equal(weekStart("2026-12-20"), "2026-12-14")
})

test("a month is shown in whole weeks", () => {
  assert.deepEqual(shownRange("2026-12-31"), { from: "2026-11-30", to: "2027-01-04" })
  // February 2027 starts on a Monday and ends on a Sunday.
  assert.deepEqual(shownRange("2027-02-10"), { from: "2027-02-01", to: "2027-03-01" })
})

test("everything from shortly before today is read together, and an older month as well when it is shown", () => {
  const today = "2026-12-25"
  const near = { from: "2026-09-28", to: null }
  for (const day of [today, "2026-10-01", "2027-06-01", "2031-01-01"]) assert.deepEqual(readRanges(day, today), [near])
  assert.deepEqual(readRanges("2026-09-30", today), [{ from: "2026-08-31", to: "2026-10-05" }, near])
})

test("moving a month lands on its first day, or on today when it is there", () => {
  assert.equal(stepMonth("2026-12-31", 1, "2026-12-25"), "2027-01-01")
  assert.equal(stepMonth("2027-01-31", -1, "2026-12-25"), "2026-12-25")
  assert.equal(stepMonth("2026-12-25", -1, "2026-12-25"), "2026-11-01")
  assert.equal(monthStart("2026-12-19", 1), "2027-01-01")
})

test("titles and headings name days the South African way", () => {
  assert.equal(monthTitle("2026-12-19"), "December 2026")
  assert.deepEqual(dayHeading("2026-12-19", "2026-12-19"), { name: "Today", date: "19 December" })
  assert.deepEqual(dayHeading("2026-12-20", "2026-12-19"), { name: "Tomorrow", date: "20 December" })
  assert.deepEqual(dayHeading("2027-01-05", "2026-12-19"), { name: "Tuesday", date: "5 January 2027" })
})
