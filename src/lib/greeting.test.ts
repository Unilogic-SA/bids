import assert from "node:assert/strict"
import test from "node:test"

import {
  ALL_GREETING_LINES,
  GREETING_AWAY_MS,
  greetingName,
  greetingPool,
  greetingSlot,
  greetingText,
  isReturn,
  pickGreeting,
} from "./greeting"

// Local-time dates, since the greeting follows the device's clock.
const at = (day: number, hour: number) => new Date(2026, 11, day, hour, 15)
// 14 December 2026 is a Monday; 12 December is a Saturday.
const MONDAY = 14
const SATURDAY = 12

test("maps the hour to a part of the day", () => {
  assert.equal(greetingSlot(at(MONDAY, 5)), "early")
  assert.equal(greetingSlot(at(MONDAY, 7)), "morning")
  assert.equal(greetingSlot(at(MONDAY, 12)), "afternoon")
  assert.equal(greetingSlot(at(MONDAY, 17)), "evening")
  assert.equal(greetingSlot(at(MONDAY, 21)), "late")
  assert.equal(greetingSlot(at(MONDAY, 2)), "late")
})

test("adds weekend lines only on weekend days", () => {
  assert.ok(greetingPool(at(SATURDAY, 10)).some((line) => line.id.startsWith("weekend-")))
  assert.ok(!greetingPool(at(MONDAY, 10)).some((line) => line.id.startsWith("weekend-")))
  assert.ok(!greetingPool(at(SATURDAY, 22)).some((line) => line.id.startsWith("weekend-")))
})

test("never repeats the last line when there is another", () => {
  const date = at(MONDAY, 22)
  for (const line of greetingPool(date)) {
    for (const random of [0, 0.5, 0.999]) assert.notEqual(pickGreeting(date, line.id, () => random).id, line.id)
  }
})

test("keeps time-specific hellos in their part of the day", () => {
  for (const hour of [13, 18, 23, 2]) {
    assert.ok(!greetingPool(at(MONDAY, hour)).some((line) => line.hello === "Goeie môre" || line.hello === "Avuxeni"))
  }
})

test("writes the line with and without a name", () => {
  const molo = ALL_GREETING_LINES.find((line) => line.id === "early-molo")!
  assert.equal(greetingText(molo, "Mbasa", at(MONDAY, 5)), "Molo, Mbasa. You're up early")
  assert.equal(greetingText(molo, null, at(MONDAY, 5)), "Molo, you're up early")
  const howzit = ALL_GREETING_LINES.find((line) => line.id === "weekend-howzit")!
  assert.equal(greetingText(howzit, "Thandi", at(SATURDAY, 10)), "Howzit, Thandi. Working on a Saturday?")
  const plain = ALL_GREETING_LINES.find((line) => line.id === "morning-sawubona")!
  assert.equal(greetingText(plain, null, at(MONDAY, 9)), "Sawubona")
})

test("uses the first name only, never an email", () => {
  assert.equal(greetingName("  Mbasa Mzamo "), "Mbasa")
  assert.equal(greetingName("someone@example.test"), null)
  assert.equal(greetingName(""), null)
  assert.equal(greetingName(null), null)
})

test("greets on a first visit or after being away long enough", () => {
  const now = Date.UTC(2026, 11, 12, 8)
  assert.equal(isReturn(now, null), true)
  assert.equal(isReturn(now, now - GREETING_AWAY_MS), true)
  assert.equal(isReturn(now, now - GREETING_AWAY_MS + 1), false)
})

test("keeps every line short", () => {
  for (const line of ALL_GREETING_LINES) assert.ok(greetingText(line, "Nomvuselelo", at(SATURDAY, 10)).length <= 48, line.id)
})
