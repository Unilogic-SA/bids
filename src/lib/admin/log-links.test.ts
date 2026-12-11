import assert from "node:assert/strict"
import { test } from "node:test"

import { adminActionLabel, adminTargetHref, parseActionFilter } from "./log-links"

test("log targets link to their admin page", () => {
  assert.equal(adminTargetHref("service_request", "abc"), "/admin/requests?request=abc")
  assert.equal(adminTargetHref("admin_factor", "f1"), "/admin/security")
  assert.equal(adminTargetHref("tender", null), null)
  assert.equal(adminTargetHref("unknown_thing", "x"), null)
})

test("only action-shaped filters are accepted", () => {
  assert.equal(parseActionFilter("service_request.update"), "service_request.update")
  assert.equal(parseActionFilter(["content.publish", "x"]), "content.publish")
  assert.equal(parseActionFilter("drop table"), null)
  assert.equal(parseActionFilter(undefined), null)
})

test("unknown actions show their raw name", () => {
  assert.equal(adminActionLabel("service_request.update"), "Request updated")
  assert.equal(adminActionLabel("people.suspend"), "people.suspend")
})
