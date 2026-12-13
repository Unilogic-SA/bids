import assert from "node:assert/strict"
import test from "node:test"

import { dayString, parseDay } from "./dates"

test("a date keeps its day whatever the time zone", () => {
  for (const day of ["2026-01-01", "2026-12-31", "2028-02-29"]) assert.equal(dayString(parseDay(day)!), day)
})

test("what isn't a date is refused", () => {
  for (const value of ["", null, undefined, "2026-02-30", "2026-13-01", "12 Dec 2026", "2026-12-12T10:00"]) assert.equal(parseDay(value), null)
})
