import assert from "node:assert/strict"
import { test } from "node:test"

import { adminActionLabel, adminLogHrefForTarget, adminTargetHref, adminTargetLabel, parseActionFilter, parseTargetFilter } from "./log-links"

test("log targets link to their admin page", () => {
  assert.equal(adminTargetHref("service_request", "abc"), "/admin/requests/abc")
  assert.equal(adminTargetHref("admin_factor", "f1"), "/admin/security")
  assert.equal(adminTargetHref("tender", null), null)
  assert.equal(adminTargetHref("unknown_thing", "x"), null)
})

test("targets read as words, with a short id where it helps", () => {
  assert.equal(adminTargetLabel("person", "3f2a0c1e-0000-4000-8000-000000000000"), "Person 3f2a0c1e")
  assert.equal(adminTargetLabel("content_guide", "csd-registration"), "Guide csd-registration")
  assert.equal(adminTargetLabel("service_request_list", "all"), "Requests")
  assert.equal(adminTargetLabel("new_kind", null), "new kind")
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

test("target filters need a type and an id", () => {
  assert.deepEqual(parseTargetFilter("person:3f2a"), { targetType: "person", targetId: "3f2a" })
  assert.deepEqual(parseTargetFilter(["workspace:w:1", "x"]), { targetType: "workspace", targetId: "w:1" })
  assert.equal(parseTargetFilter("person:"), null)
  assert.equal(parseTargetFilter(":abc"), null)
  assert.equal(parseTargetFilter("Bad Type:abc"), null)
  assert.equal(parseTargetFilter("person:a\nb"), null)
  assert.equal(parseTargetFilter(`person:${"x".repeat(201)}`), null)
  assert.equal(parseTargetFilter(undefined), null)
})

test("a target's log link round-trips through the filter", () => {
  const href = adminLogHrefForTarget("workspace", "a b/c")
  assert.equal(href, "/admin/log?target=workspace%3Aa%20b%2Fc")
  const value = new URL(href, "https://example.test").searchParams.get("target") ?? undefined
  assert.deepEqual(parseTargetFilter(value), { targetType: "workspace", targetId: "a b/c" })
})
