import assert from "node:assert/strict"
import test from "node:test"
import { dayHeading, listRange, monthStart, monthTitle, readRange, shortDate, shownRange, stepMonth, weekStart } from "./range"

test("weeks start on Monday", () => {
  assert.equal(weekStart("2026-12-14"), "2026-12-14")
  assert.equal(weekStart("2026-12-20"), "2026-12-14")
})

test("a month is shown in whole weeks, with a list from the chosen day to the end of the next month", () => {
  assert.deepEqual(shownRange("2026-12-31"), { from: "2026-11-30", to: "2027-02-01" })
  assert.deepEqual(listRange("2026-12-31"), { from: "2026-12-31", to: "2027-02-01" })
  // February 2027 starts on a Monday.
  assert.equal(shownRange("2027-02-10").from, "2027-02-01")
})

test("months near today are read together, and any other by itself", () => {
  const near = readRange("2026-12-25", "2026-12-25")
  assert.deepEqual(near, { from: "2026-09-28", to: "2027-07-01" })
  assert.deepEqual(readRange("2026-10-01", "2026-12-25"), near)
  assert.deepEqual(readRange("2027-05-31", "2026-12-25"), near)
  assert.deepEqual(readRange("2027-06-01", "2026-12-25"), { from: "2027-05-31", to: "2027-08-01" })
  assert.deepEqual(readRange("2026-09-30", "2026-12-25"), { from: "2026-08-31", to: "2026-11-01" })
})

test("moving a month lands on its first day, or on today when it is there", () => {
  assert.equal(stepMonth("2026-12-31", 1, "2026-12-25"), "2027-01-01")
  assert.equal(stepMonth("2027-01-31", -1, "2026-12-25"), "2026-12-25")
  assert.equal(stepMonth("2026-12-25", -1, "2026-12-25"), "2026-11-01")
  assert.equal(monthStart("2026-12-19", 1), "2027-01-01")
})

test("titles and headings name days the South African way", () => {
  assert.equal(monthTitle("2026-12-19"), "December 2026")
  assert.equal(shortDate("2026-12-22"), "22 Dec")
  assert.deepEqual(dayHeading("2026-12-19", "2026-12-19"), { name: "Today", date: "19 December" })
  assert.deepEqual(dayHeading("2026-12-20", "2026-12-19"), { name: "Tomorrow", date: "20 December" })
  assert.deepEqual(dayHeading("2027-01-05", "2026-12-19"), { name: "Tuesday", date: "5 January 2027" })
})
