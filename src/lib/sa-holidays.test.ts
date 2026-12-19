import assert from "node:assert/strict"
import test from "node:test"
import { publicHoliday } from "./sa-holidays"
import { addDays } from "./workspace/todo-dates"

function year(year: number) {
  const found: [string, string][] = []
  for (let day = `${year}-01-01`; day <= `${year}-12-31`; day = addDays(day, 1)) {
    const name = publicHoliday(day)
    if (name) found.push([day, name])
  }
  return found
}

test("2026 matches the list on gov.za", () => {
  assert.deepEqual(year(2026), [
    ["2026-01-01", "New Year’s Day"],
    ["2026-03-21", "Human Rights Day"],
    ["2026-04-03", "Good Friday"],
    ["2026-04-06", "Family Day"],
    ["2026-04-27", "Freedom Day"],
    ["2026-05-01", "Workers’ Day"],
    ["2026-06-16", "Youth Day"],
    ["2026-08-09", "National Women’s Day"],
    ["2026-08-10", "National Women’s Day observed"],
    ["2026-09-24", "Heritage Day"],
    ["2026-12-16", "Day of Reconciliation"],
    ["2026-12-25", "Christmas Day"],
    ["2026-12-26", "Day of Goodwill"]
  ])
})

test("2027 has two holidays on a Sunday, each with its Monday", () => {
  assert.deepEqual(year(2027), [
    ["2027-01-01", "New Year’s Day"],
    ["2027-03-21", "Human Rights Day"],
    ["2027-03-22", "Human Rights Day observed"],
    ["2027-03-26", "Good Friday"],
    ["2027-03-29", "Family Day"],
    ["2027-04-27", "Freedom Day"],
    ["2027-05-01", "Workers’ Day"],
    ["2027-06-16", "Youth Day"],
    ["2027-08-09", "National Women’s Day"],
    ["2027-09-24", "Heritage Day"],
    ["2027-12-16", "Day of Reconciliation"],
    ["2027-12-25", "Christmas Day"],
    ["2027-12-26", "Day of Goodwill"],
    ["2027-12-27", "Day of Goodwill observed"]
  ])
})

test("a Sunday holiday adds nothing when its Monday already is one", () => {
  assert.equal(publicHoliday("2022-12-25"), "Christmas Day")
  assert.equal(publicHoliday("2022-12-26"), "Day of Goodwill")
  assert.equal(publicHoliday("2022-12-27"), null)
})

test("two holidays on one day keep both names", () => {
  assert.equal(publicHoliday("2008-03-21"), "Human Rights Day and Good Friday")
})
