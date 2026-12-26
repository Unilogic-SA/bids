import assert from "node:assert/strict"
import test from "node:test"

import { customerMessageEmail, customerQuoteEmail, customerRequestEmail, requestCompleteEmail, servicesInbox, teamMessageEmail, teamRequestEmail } from "./emails"

const request = {
  serviceName: "Tender drafting",
  contactName: "Thandi <b>Mokoena</b>",
  companyName: "",
  customerEmail: "thandi@example.test",
  answers: [["Tender", "RFQ 12 & more"], ["Help needed with", "The whole response"]] as [string, string][],
  note: "Need it by Friday & quickly",
  createdAt: new Date("2026-12-11T10:00:00Z"),
  adminUrl: "https://www.openbid.co.za/admin/requests/00000000-0000-4000-8000-000000000001",
  spaceUrl: "https://www.openbid.co.za/workspace/services/00000000-0000-4000-8000-000000000001",
}

test("SERVICES_INBOX takes one or more addresses and drops junk", () => {
  assert.deepEqual(servicesInbox("team@example.test"), ["team@example.test"])
  assert.deepEqual(servicesInbox(" a@example.test, b@example.test;a@example.test not-an-email "), ["a@example.test", "b@example.test"])
  assert.deepEqual(servicesInbox(""), [])
  assert.deepEqual(servicesInbox(undefined), [])
})

test("the team's email carries the answers, escapes what was typed and opens the request", () => {
  const email = teamRequestEmail(request)
  assert.equal(email.subject, "New request: Tender drafting")
  assert.ok(email.html.includes("Thandi &lt;b&gt;Mokoena&lt;/b&gt;"))
  assert.ok(!email.html.includes("<b>Mokoena</b>"))
  for (const part of ["RFQ 12 &amp; more", "The whole response", "Not given", "Friday &amp; quickly", request.adminUrl]) assert.ok(email.html.includes(part), part)
  assert.ok(email.text.includes("thandi@example.test"))
})

test("the customer's confirmation opens their space and says nothing was paid", () => {
  const email = customerRequestEmail(request)
  assert.equal(email.subject, "We’ve got your tender drafting request")
  for (const part of ["No payment has been taken.", "one working day", request.spaceUrl]) assert.ok(email.text.includes(part), part)
})

test("later emails say what is new, never what was written, and point back to the app", () => {
  const about = { serviceName: "Compliance house", contactName: "Sipho <i>", url: "https://www.openbid.co.za/workspace/services/x" }
  for (const email of [customerMessageEmail(about), customerQuoteEmail(about), requestCompleteEmail(about)]) {
    assert.match(email.subject, /compliance house/)
    assert.ok(email.html.includes(about.url) && email.text.includes(about.url))
    assert.ok(email.html.includes("Sipho &lt;i&gt;") && !email.html.includes("Sipho <i>"))
    assert.match(email.text, /answer in OpenBids/)
  }
  assert.ok(teamMessageEmail({ ...about, companyName: "Acme" }).text.includes("Sipho <i> (Acme) wrote about their compliance house request."))
})
