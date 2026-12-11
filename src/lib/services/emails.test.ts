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

test("completion email names the service and invites a reply", async () => {
  const { requestCompleteEmail } = await import("./emails")
  const email = requestCompleteEmail({ serviceName: "CIDB Grade 1 registration", contactName: "Sipho", serviceUrl: "https://www.openbid.co.za/services/cidb-grade-1" })
  assert.equal(email.subject, "Your CIDB Grade 1 registration request is complete")
  assert.ok(email.html.includes("reply to this email"))
})

test("admin statuses match the database check", async () => {
  const { readFile } = await import("node:fs/promises")
  const migration = await readFile("supabase/migrations/20261211180000_service_requests.sql", "utf8")
  const admin = await readFile("src/lib/services/admin.ts", "utf8")
  const table = await readFile("src/components/admin/service-requests-table.tsx", "utf8")
  for (const status of ["new", "contacted", "in_progress", "waiting_on_customer", "done", "closed"]) {
    assert.ok(migration.includes(`'${status}'`), status)
    assert.ok(admin.includes(`value: "${status}"`), status)
    assert.ok(table.includes(`["${status}",`), status)
  }
})
