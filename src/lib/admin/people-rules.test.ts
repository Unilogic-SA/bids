import assert from "node:assert/strict"
import { test } from "node:test"

import { displayNameInput, isSuspended, parsePage, parsePeopleQuery, personSchema, suspendProblem, suspendReasonInput } from "./people-rules"

const ME = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const THEM = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"

test("you can't suspend yourself or an admin", () => {
  assert.match(suspendProblem({ actorId: ME, targetId: ME, targetIsAdmin: true }) ?? "", /your own account/)
  assert.match(suspendProblem({ actorId: ME, targetId: THEM, targetIsAdmin: true }) ?? "", /Admin accounts/)
  assert.equal(suspendProblem({ actorId: ME, targetId: THEM, targetIsAdmin: false }), null)
})

test("an account is suspended only while its ban runs", () => {
  const now = new Date("2026-12-12T10:00:00Z")
  assert.equal(isSuspended(null, now), false)
  assert.equal(isSuspended("2126-12-12T10:00:00Z", now), true)
  assert.equal(isSuspended("2026-12-12T09:59:59Z", now), false)
})

test("search and page values from the address are cleaned", () => {
  assert.equal(parsePeopleQuery(["  acme  ", "x"]), "acme")
  assert.equal(parsePeopleQuery("x".repeat(300)).length, 100)
  assert.equal(parsePage("3"), 3)
  for (const bad of ["0", "-1", "1.5", "abc", undefined, "99999"]) assert.equal(parsePage(bad), 1)
})

test("a suspension needs a reason, and names stay plain text", () => {
  assert.equal(suspendReasonInput.safeParse("   ").success, false)
  assert.equal(suspendReasonInput.parse("  Spam sign-ups "), "Spam sign-ups")
  assert.equal(displayNameInput.parse("  Thandi "), "Thandi")
  assert.equal(displayNameInput.parse(""), "")
  assert.equal(displayNameInput.safeParse("<b>Thandi</b>").success, false)
})

test("the person view has no field for bid, quote or to-do content", () => {
  const keys = Object.keys(personSchema.shape).sort()
  assert.deepEqual(keys, ["banned_until", "created_at", "display_name", "email", "email_confirmed_at", "id", "is_admin", "last_sign_in_at", "requests", "sign_in_methods", "workspaces"])
})
