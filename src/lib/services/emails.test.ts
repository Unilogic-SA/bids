import assert from "node:assert/strict"
import test from "node:test"

import { customerRequestEmail, servicesInbox, teamRequestEmail } from "./emails"

const request = {
  id: "00000000-0000-4000-8000-000000000001",
  serviceName: "CSD registration",
  priceLabel: "R550",
  contactName: "Thandi <b>Mokoena</b>",
  phone: "0821234567",
  companyName: "",
  note: "Need it by Friday & quickly",
  customerEmail: "thandi@example.test",
  createdAt: new Date("2026-12-11T10:00:00Z"),
  adminUrl: "https://www.openbid.co.za/admin/requests?request=00000000-0000-4000-8000-000000000001",
  serviceUrl: "https://www.openbid.co.za/services/csd-registration",
}

test("SERVICES_INBOX takes one or more addresses and drops junk", () => {
  assert.deepEqual(servicesInbox("team@example.test"), ["team@example.test"])
  assert.deepEqual(servicesInbox(" a@example.test, b@example.test;a@example.test not-an-email "), ["a@example.test", "b@example.test"])
  assert.deepEqual(servicesInbox(""), [])
  assert.deepEqual(servicesInbox(undefined), [])
})

test("team email names the service, escapes what the customer typed and links to admin", () => {
  const email = teamRequestEmail(request)
  assert.equal(email.subject, "New request: CSD registration")
  assert.ok(email.html.includes("Thandi &lt;b&gt;Mokoena&lt;/b&gt;"))
  assert.ok(!email.html.includes("<b>Mokoena</b>"))
  assert.ok(email.html.includes("082 123 4567"))
  assert.ok(email.html.includes("Not given"))
  assert.ok(email.html.includes("Friday &amp; quickly"))
  assert.ok(email.html.includes(request.adminUrl.replace(/&/g, "&amp;")) || email.html.includes(request.adminUrl))
  assert.ok(email.text.includes("thandi@example.test"))
})

test("customer email confirms the request and that nothing was paid", () => {
  const email = customerRequestEmail(request)
  assert.equal(email.subject, "We've got your CSD registration request")
  assert.ok(email.text.includes("No payment has been taken."))
  assert.ok(email.text.includes("one working day"))
})
