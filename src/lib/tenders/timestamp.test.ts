import assert from "node:assert/strict"
import test from "node:test"

import { isElapsedTenderTimestamp, parseTenderTimestamp } from "./timestamp"

test("treats timezone-free source timestamps as South African time", () => {
  assert.equal(parseTenderTimestamp("2026-09-09 10:00:00")?.toISOString(), "2026-09-09T08:00:00.000Z")
  assert.equal(parseTenderTimestamp("2026-09-09T10:00:00+02:00")?.toISOString(), "2026-09-09T08:00:00.000Z")
})

test("rejects missing, date-only and impossible timestamps", () => {
  for (const value of [null, "", "2026-09-09", "2026-02-31T10:00:00+02:00"]) assert.equal(parseTenderTimestamp(value), null)
})

test("knows when a tender timestamp has passed", () => {
  const now = Date.parse("2026-09-09T08:00:00Z")
  assert.equal(isElapsedTenderTimestamp("2026-09-09T09:59:00+02:00", now), true)
  assert.equal(isElapsedTenderTimestamp("2026-09-09T10:01:00+02:00", now), false)
})
