import { test } from "node:test"
import assert from "node:assert/strict"
import { addDays, dayBeforeClosing, dueAfterClosing, dueLabel, initials, isOverdue, sastToday } from "./todo-dates"

// Thursday 11 December 2026, 23:30 SAST (21:30 UTC).
const now = Date.parse("2026-12-11T21:30:00Z")

test("today is the SAST calendar day, even late in the evening UTC", () => {
  assert.equal(sastToday(Date.parse("2026-12-11T22:30:00Z")), "2026-12-12")
  assert.equal(sastToday(now), "2026-12-11")
  assert.equal(addDays("2026-12-31", 1), "2027-01-01")
})

test("day before closing uses the SAST closing day", () => {
  // Monday 14 December 2026 at 11:00 SAST.
  assert.equal(dayBeforeClosing("2026-12-14T09:00:00Z"), "2026-12-13")
  // 00:30 SAST on the 15th is still the 14th in UTC.
  assert.equal(dayBeforeClosing("2026-12-14T22:30:00Z"), "2026-12-14")
  assert.equal(dayBeforeClosing(null), null)
})

test("due labels read as today, tomorrow, a weekday or a short date", () => {
  assert.equal(dueLabel("2026-12-11", now), "Today")
  assert.equal(dueLabel("2026-12-12", now), "Tomorrow")
  assert.equal(dueLabel("2026-12-15", now), "Tue")
  assert.match(dueLabel("2026-12-25", now), /25 Dec/)
  assert.match(dueLabel("2026-12-10", now), /10 Dec/)
  assert.match(dueLabel("2027-01-20", now), /2027/)
})

test("overdue and after-closing checks compare calendar days", () => {
  assert.equal(isOverdue("2026-12-10", now), true)
  assert.equal(isOverdue("2026-12-11", now), false)
  assert.equal(isOverdue(null, now), false)
  assert.equal(dueAfterClosing("2026-12-15", "2026-12-14T09:00:00Z"), true)
  assert.equal(dueAfterClosing("2026-12-14", "2026-12-14T09:00:00Z"), false)
  assert.equal(dueAfterClosing("2026-12-15", null), false)
})

test("initials take the first and last word", () => {
  assert.equal(initials("Thandi Mokoena"), "TM")
  assert.equal(initials("sipho.dlamini@example.test"), "SD")
  assert.equal(initials("Lee"), "LE")
})
