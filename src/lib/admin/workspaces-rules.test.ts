import assert from "node:assert/strict"
import { test } from "node:test"

import { eventLabel, invitationState, removeMemberProblem, sendStatusLabel, workspaceSchema } from "./workspaces-rules"

const OWNER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const MEMBER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
const members = [
  { user_id: OWNER, email: "o@example.test", display_name: null, role: "owner" as const, joined_at: "2026-12-01T00:00:00Z" },
  { user_id: MEMBER, email: "m@example.test", display_name: null, role: "member" as const, joined_at: "2026-12-02T00:00:00Z" },
]

test("the owner can't be removed, and only members can be", () => {
  assert.match(removeMemberProblem({ owner_user_id: OWNER, members }, OWNER) ?? "", /owner can't be removed/)
  assert.equal(removeMemberProblem({ owner_user_id: OWNER, members }, MEMBER), null)
  assert.match(removeMemberProblem({ owner_user_id: OWNER, members }, "cccccccc-cccc-4ccc-8ccc-cccccccccccc") ?? "", /isn't in this workspace/)
})

test("a failed invitation shows its error code in plain words", () => {
  assert.equal(sendStatusLabel({ send_status: "failed", send_error_code: "rejected" }), "Didn't send: the email service refused it (rejected)")
  assert.equal(sendStatusLabel({ send_status: "failed", send_error_code: "mystery" }), "Didn't send: unknown error (mystery)")
  assert.equal(sendStatusLabel({ send_status: "failed", send_error_code: null }), "Didn't send")
  assert.equal(sendStatusLabel({ send_status: "sent", send_error_code: null }), "Sent")
})

test("an invitation is accepted, cancelled, expired or pending", () => {
  const now = new Date("2026-12-12T10:00:00Z")
  const base = { accepted_at: null, revoked_at: null, expires_at: "2026-12-15T10:00:00Z" }
  assert.equal(invitationState(base, now), "pending")
  assert.equal(invitationState({ ...base, expires_at: "2026-12-12T09:00:00Z" }, now), "expired")
  assert.equal(invitationState({ ...base, revoked_at: "2026-12-11T00:00:00Z" }, now), "cancelled")
  assert.equal(invitationState({ ...base, accepted_at: "2026-12-11T00:00:00Z" }, now), "accepted")
})

test("notification rows show a kind, never their content", () => {
  assert.equal(eventLabel("deadline"), "Closing date changed")
  assert.equal(eventLabel("something_new"), "something new")
  const eventShape = Object.keys(workspaceSchema.shape.events.element.shape).sort()
  assert.deepEqual(eventShape, ["detected_at", "kind"])
  assert.deepEqual(Object.keys(workspaceSchema.shape.counts.shape).sort(), ["bids_active", "bids_archived", "bids_submitted", "quotes", "quotes_sent", "todos_done", "todos_open"])
})
