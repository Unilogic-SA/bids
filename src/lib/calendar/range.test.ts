import assert from "node:assert/strict"
import test from "node:test"
import { dayHeading, longDay, monthStart, shortDay, stepDay, viewRange, viewTitle, weekAhead, weekStart } from "./range"

test("weeks start on Monday", () => {
  assert.equal(weekStart("2026-12-14"), "2026-12-14")
  assert.equal(weekStart("2026-12-20"), "2026-12-14")
})

test("a month shows whole weeks around it", () => {
  assert.deepEqual(viewRange("month", "2026-12-19"), { from: "2026-11-30", to: "2027-01-04" })
  // February 2027 starts on a Monday and ends on a Sunday.
  assert.deepEqual(viewRange("month", "2027-02-10"), { from: "2027-02-01", to: "2027-03-01" })
})

test("a week runs from Monday to Sunday, and its arrows land on Mondays", () => {
  assert.deepEqual(viewRange("week", "2026-12-19"), { from: "2026-12-14", to: "2026-12-21" })
  assert.equal(stepDay("week", "2026-12-19", 1), "2026-12-21")
  assert.equal(stepDay("week", "2026-12-19", -1), "2026-12-07")
  assert.equal(viewTitle("week", "2026-12-19"), "14 – 20 Dec 2026")
  assert.equal(viewTitle("week", "2026-12-01"), "30 Nov – 6 Dec 2026")
})

test("arrows move by a month, or by the agenda's eight weeks", () => {
  assert.equal(stepDay("month", "2026-12-31", 1), "2027-01-01")
  assert.equal(stepDay("month", "2027-01-31", -1), "2026-12-01")
  assert.equal(stepDay("agenda", "2026-12-19", 1), "2027-02-13")
  assert.equal(monthStart("2026-12-19"), "2026-12-01")
})

test("titles and headings name days the South African way", () => {
  assert.equal(viewTitle("month", "2026-12-19"), "December 2026")
  assert.equal(viewTitle("agenda", "2026-12-19"), "19 Dec 2026 – 12 Feb 2027")
  assert.deepEqual(dayHeading("2026-12-19", "2026-12-19"), { name: "Today", date: "19 December" })
  assert.deepEqual(dayHeading("2027-01-05", "2026-12-19"), { name: "Tuesday", date: "5 January 2027" })
  assert.equal(longDay("2026-12-20", "2026-12-19"), "tomorrow")
  assert.equal(longDay("2026-12-21", "2026-12-19"), "Monday 21 December")
})

test("the week ahead is today and the next six days, named briefly", () => {
  assert.deepEqual(weekAhead("2026-12-28"), { from: "2026-12-28", to: "2027-01-04" })
  assert.equal(shortDay("2026-12-19", "2026-12-19"), "Today")
  assert.equal(shortDay("2026-12-20", "2026-12-19"), "Tomorrow")
  assert.equal(shortDay("2026-12-23", "2026-12-19"), "Wed 23 Dec")
})
