import assert from "node:assert/strict"
import test from "node:test"
import { formatClosingUrgency, formatTenderStatusTag, normalizeTenderTitle } from "./presentation"

test("normalizes uppercase display titles while retaining acronyms and mixed case", () => {
  assert.equal(
    normalizeTenderTitle("SUPPLY OF ICT AND CCTV FOR SITA"),
    "Supply of ICT and CCTV for SITA"
  )
  assert.equal(
    normalizeTenderTitle("Supply iPhone devices"),
    "Supply iPhone devices"
  )
  assert.equal(normalizeTenderTitle(""), null)
})

test("urgency emphasizes only near deadlines and uses SAST calendar days", () => {
  const now = Date.parse("2026-10-05T21:30:00Z")
  assert.equal(
    formatClosingUrgency("2026-10-06T23:45:00+02:00", now).label,
    "Closes tomorrow"
  )
  assert.equal(
    formatClosingUrgency("2026-10-07T10:00:00+02:00", now).tone,
    "soon"
  )
  assert.equal(
    formatClosingUrgency("2026-10-10T10:00:00+02:00", now).tone,
    "open"
  )
  assert.equal(
    formatClosingUrgency("2026-12-10T10:00:00+02:00", now).tone,
    "open"
  )
  assert.equal(
    formatClosingUrgency("2026-10-05T10:00:00+02:00", now).label,
    "Closed"
  )
  assert.equal(formatClosingUrgency("2026-10-06T08:00:00+02:00", now).tone, "urgent")
  assert.equal(formatClosingUrgency("invalid", now).label, "Closing date TBC")
})

test("status tag says status and time left once, coloured only when close", () => {
  const now = Date.parse("2026-10-05T21:30:00Z")
  assert.deepEqual(formatTenderStatusTag("2026-10-06T23:45:00+02:00", now), {
    tone: "soon",
    label: "Closes tomorrow",
  })
  assert.deepEqual(formatTenderStatusTag("2026-10-10T10:00:00+02:00", now), {
    tone: "open",
    label: "Open · closes in 5 days",
  })
  assert.equal(formatTenderStatusTag("2026-10-27T10:00:00+02:00", now).label, "Open · closes in 3 weeks")
  assert.equal(formatTenderStatusTag("2027-01-20T10:00:00+02:00", now).label, "Open · closes 20 Jan")
  assert.equal(formatTenderStatusTag("2026-10-05T10:00:00+02:00", now).label, "Closed")
  assert.equal(formatTenderStatusTag(null, now).label, "Open · closing date TBC")
})
