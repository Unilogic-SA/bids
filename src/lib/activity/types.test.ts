import assert from "node:assert/strict"
import { test } from "node:test"
import { activityMessage, activityBidHref, ago, until, type ActivityReason } from "./types"
function reason(kind: ActivityReason["kind"], payload: ActivityReason["payload"]): ActivityReason {
  return { key: "test", kind, payload, unread: true, detectedAt: "2026-10-20T10:00:00Z", snoozedUntil: null }
}
const NOW = Date.parse("2026-10-20T06:00:00Z")
test("each notification says exactly what changed, in SAST, with one clear next step", () => {
  const moved = activityMessage(reason("deadline", { previous: "2026-10-23T09:00:00Z", current: "2026-10-20T09:00:00Z" }), NOW)
  assert.match(moved.title, /earlier/)
  assert.equal(moved.tone, "warning")
  assert.match(moved.detail, /11:00 SAST/)
  assert.equal(activityMessage(reason("deadline", { previous: "2026-10-20T09:00:00Z", current: "2026-10-23T09:00:00Z" }), NOW).title, "Closing date extended")
  assert.match(activityMessage(reason("closing", { closingAt: "2026-10-20T09:00:00Z", passed: true }), NOW).detail, /Record your submission/)
  assert.equal(activityMessage(reason("closing", { closingAt: "2026-10-20T09:00:00Z", passed: false }), NOW).title, "Closes in 3 hours")
  assert.equal(activityMessage(reason("briefing", { briefingAt: "2026-10-23T08:00:00Z" }), NOW).title, "Compulsory briefing in 3 days")
  const cancelled = activityMessage(reason("cancelled", { status: "withdrawn" }), NOW)
  assert.match(cancelled.title, /withdrawn/)
  assert.equal(cancelled.tone, "destructive")
  assert.equal(activityBidHref("a/b"), "/workspace?bid=a%2Fb")
})
test("relative times stay coarse", () => {
  assert.equal(until("2026-10-20T06:30:00Z", NOW), "in 30 minutes")
  assert.equal(until("2026-10-21T12:00:00Z", NOW), "in 30 hours")
  assert.equal(ago("2026-10-20T05:58:00Z", NOW), "2m")
  assert.equal(ago("2026-10-18T05:00:00Z", NOW), "2d")
})
