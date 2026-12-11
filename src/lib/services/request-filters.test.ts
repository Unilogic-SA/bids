import assert from "node:assert/strict"
import test from "node:test"

import { invitationSendFilter, parseRequestFilters, statusesFor } from "./request-filters"

const slugs = ["csd-registration", "tax-compliance-pin"]

test("Requests shows open requests of every service by default", () => {
  assert.deepEqual(parseRequestFilters({}, slugs), { status: "open", service: null })
  assert.deepEqual(statusesFor("open"), ["new", "contacted", "in_progress", "waiting_on_customer"])
})

test("every open CSD request is one filter", () => {
  assert.deepEqual(parseRequestFilters({ status: "open", service: "csd-registration" }, slugs), { status: "open", service: "csd-registration" })
})

test("unknown filter values fall back instead of failing", () => {
  assert.deepEqual(parseRequestFilters({ status: "weird", service: "nope" }, slugs), { status: "open", service: null })
  assert.deepEqual(parseRequestFilters({ status: ["done", "new"] }, slugs), { status: "done", service: null })
  assert.equal(statusesFor("all"), null)
  assert.deepEqual(statusesFor("new"), ["new"])
})

test("an unconfirmed send counts as not sent only after a minute", () => {
  assert.equal(
    invitationSendFilter(new Date("2026-12-11T10:01:00Z")),
    "send_status.eq.failed,send_status.eq.unknown,and(send_status.eq.sending,last_send_attempt_at.lt.2026-12-11T10:00:00.000Z)"
  )
})
