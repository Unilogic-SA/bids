import assert from "node:assert/strict"
import { test } from "node:test"
import { activityMessage, activityBidHref, activityHref, ago, until, type ActivityReason } from "./types"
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
  assert.equal(activityMessage(reason("closing", { closingAt: "2026-10-20T09:00:00Z", passed: false }), NOW).detail, "Submissions close Tue, 20 Oct, 11:00 SAST.")
  assert.match(activityMessage(reason("closing", { closingAt: "2026-10-20T09:00:00Z", passed: false, draftQuote: "110958" }), NOW).detail, / Quote 110958 is still a draft\.$/)
  assert.match(activityMessage(reason("closing", { closingAt: "2026-10-20T09:00:00Z", passed: true, draftQuote: "110958 Rev 2" }), NOW).detail, /archive the bid\. Quote 110958 Rev 2 is still a draft\.$/)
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
test("to-do reasons name the to-do, who assigned it and when it is due (#147)", () => {
  const assigned = activityMessage(reason("todo_assigned", { label: "Price the BOQ", by: "Thandi", dueOn: "2026-12-14" }), NOW)
  assert.equal(assigned.title, "Thandi assigned you: Price the BOQ")
  assert.equal(assigned.detail, "Due Mon, 14 Dec.")
  assert.equal(activityMessage(reason("todo_assigned", { label: "Site visit", by: null, dueOn: null }), NOW).title, "Someone assigned you: Site visit")
  assert.equal(activityMessage(reason("todo_assigned", { label: "Site visit", by: null, dueOn: null }), NOW).detail, "No due date yet.")
  const due = activityMessage(reason("todo_due", { label: "Site visit", dueOn: "2026-10-20", overdue: false }), NOW)
  assert.equal(due.title, "Due today: Site visit")
  assert.equal(due.action, "Open my to-dos")
  const late = activityMessage(reason("todo_due", { label: "Site visit", dueOn: "2026-10-18", overdue: true }), NOW)
  assert.equal(late.title, "Overdue: Site visit")
  assert.match(late.detail, /18/)
  const item = (kinds: ActivityReason["kind"][]) => ({ bidId: "b1", reasons: kinds.map((kind) => reason(kind, {})) })
  assert.equal(activityHref(item(["todo_due", "closing"])), "/workspace?tab=todos")
  assert.equal(activityHref(item(["todo_assigned"])), "/workspace?bid=b1")
  assert.equal(activityHref(item(["closing", "todo_due"])), "/workspace?bid=b1")
})
