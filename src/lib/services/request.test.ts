import assert from "node:assert/strict"
import test from "node:test"

import { formatSaPhone, normalizeSaPhone, parseServiceRequest, whatsappNumber } from "./request"

test("South African phone numbers are accepted as people type them", () => {
  for (const value of ["082 123 4567", "0821234567", "+27 82 123 4567", "27821234567", "(021) 123-4567", "+27-21-123-4567"])
    assert.ok(normalizeSaPhone(value), value)
  assert.equal(normalizeSaPhone("+27 82 123 4567"), "0821234567")
  assert.equal(normalizeSaPhone("(021) 123-4567"), "0211234567")
  for (const value of ["", "123", "082 123 456", "08212345678", "+44 20 7946 0958", "0021234567", "082-abc-4567", "+2782123456"])
    assert.equal(normalizeSaPhone(value), null, value)
})

test("phone display and WhatsApp links", () => {
  assert.equal(formatSaPhone("0821234567"), "082 123 4567")
  assert.equal(whatsappNumber("0821234567"), "27821234567")
  assert.equal(whatsappNumber("garbage"), null)
})

test("a request needs a known service, a name and a phone number", () => {
  const ok = parseServiceRequest({ slug: "csd-registration", name: "  Thandi  ", phone: "+27 82 123 4567" })
  assert.ok(ok.ok)
  if (ok.ok) {
    assert.equal(ok.data.name, "Thandi")
    assert.equal(ok.data.phone, "0821234567")
    assert.equal(ok.data.company, "")
    assert.equal(ok.priceLabel, "R550")
  }
  const bad = parseServiceRequest({ slug: "csd-registration", name: " ", phone: "123" })
  assert.ok(!bad.ok)
  if (!bad.ok) {
    assert.equal(bad.fields.name, "Enter your name.")
    assert.match(bad.fields.phone ?? "", /South African phone number/)
  }
  const unknown = parseServiceRequest({ slug: "made-up", name: "Thandi", phone: "0821234567" })
  assert.ok(!unknown.ok)
  const long = parseServiceRequest({ slug: "liquor-licence", name: "Thandi", phone: "0821234567", note: "x".repeat(2001) })
  assert.ok(!long.ok && long.fields.note)
})
