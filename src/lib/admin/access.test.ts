import assert from "node:assert/strict"
import { test } from "node:test"

import { amrIncludesPassword, amrIncludesTotp, decideAdminAccess, normalizeTotpCode, type AdminAccessFacts } from "./access"
import { getSafeAdminNextPath } from "./redirects"

const admin: AdminAccessFacts = {
  signedIn: true,
  isAdmin: true,
  aal: "aal1",
  verifiedFactorCount: 1,
  signedInWithPassword: false,
  passedTotp: false,
}

test("no session is signed-out", () => {
  assert.deepEqual(decideAdminAccess({ ...admin, signedIn: false }), { ok: false, reason: "signed-out" })
})

test("a session that is not the admin account is not-admin, whatever its level", () => {
  assert.deepEqual(decideAdminAccess({ ...admin, isAdmin: false, aal: "aal2" }), { ok: false, reason: "not-admin" })
})

test("the admin with an authenticator needs the code until the session is aal2", () => {
  assert.deepEqual(decideAdminAccess(admin), { ok: false, reason: "needs-code" })
  assert.deepEqual(decideAdminAccess({ ...admin, aal: null }), { ok: false, reason: "needs-code" })
  assert.deepEqual(decideAdminAccess({ ...admin, signedInWithPassword: true }), { ok: false, reason: "needs-code" })
  assert.deepEqual(decideAdminAccess({ ...admin, aal: "aal2", passedTotp: true }), { ok: true })
})

test("aal2 from another second factor, such as a phone code, does not open admin", () => {
  assert.deepEqual(decideAdminAccess({ ...admin, aal: "aal2", passedTotp: false }), { ok: false, reason: "needs-code" })
})

test("totp detection reads the amr claim", () => {
  assert.equal(amrIncludesTotp([{ method: "password", timestamp: 1 }, { method: "totp", timestamp: 2 }]), true)
  assert.equal(amrIncludesTotp([{ method: "phone", timestamp: 2 }]), false)
  assert.equal(amrIncludesTotp(null), false)
})

test("first-time setup is offered only after the password", () => {
  const noFactor = { ...admin, verifiedFactorCount: 0 }
  assert.deepEqual(decideAdminAccess({ ...noFactor, signedInWithPassword: true }), { ok: false, reason: "needs-setup" })
  // A Google or emailed-code session can never enrol its own factor.
  assert.deepEqual(decideAdminAccess(noFactor), { ok: false, reason: "needs-password" })
  // aal2 without a verified factor is not trusted either.
  assert.deepEqual(decideAdminAccess({ ...noFactor, aal: "aal2" }), { ok: false, reason: "needs-password" })
})

test("amr password detection accepts both claim shapes", () => {
  assert.equal(amrIncludesPassword([{ method: "password", timestamp: 1 }]), true)
  assert.equal(amrIncludesPassword(["password"]), true)
  assert.equal(amrIncludesPassword([{ method: "oauth", timestamp: 1 }, { method: "otp", timestamp: 2 }]), false)
  assert.equal(amrIncludesPassword(undefined), false)
})

test("codes are six digits, spaces removed", () => {
  assert.equal(normalizeTotpCode("123 456"), "123456")
  assert.equal(normalizeTotpCode("12345"), null)
  assert.equal(normalizeTotpCode("12a456"), null)
  assert.equal(normalizeTotpCode(123456), null)
})

test("the deep link survives sign-in for admin pages only", () => {
  assert.equal(getSafeAdminNextPath("/admin/requests?request=abc"), "/admin/requests?request=abc")
  assert.equal(getSafeAdminNextPath("/admin/security"), "/admin/security")
  assert.equal(getSafeAdminNextPath("/admin/login"), "/admin")
  assert.equal(getSafeAdminNextPath("//evil.example/admin"), "/admin")
  assert.equal(getSafeAdminNextPath("/workspace"), "/admin")
})
