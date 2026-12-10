import assert from "node:assert/strict"
import { test } from "node:test"
import type { User } from "@supabase/supabase-js"
import { completeCustomerCallback, finishCustomerLogin, oauthFailureReason, parseConfirmation, runCustomerFlow, sendCustomerEmailCode, verifyCustomerEmailCode, type FlowDependencies } from "./flows"

const user = { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", email: "a@example.test", email_confirmed_at: "2026-10-08", is_anonymous: false } as User
function adapter(overrides: Record<string, unknown> = {}, bootstrap = true) {
  const calls: Array<{ method: string; args: unknown }> = []
  const values: Record<string, unknown> = { getUser: { data: { user }, error: null }, signUp: { data: { user, session: null }, error: null }, signInWithPassword: { data: { user }, error: null }, signInWithOAuth: { data: { url: "https://provider.example.test/oauth" }, error: null }, exchangeCodeForSession: { data: { user }, error: null }, resend: { error: null }, resetPasswordForEmail: { error: null }, signOut: { error: null }, signInWithOtp: { data: {}, error: null }, verifyOtp: { data: { user: { ...user, created_at: "2026-12-09T12:00:00Z" } }, error: null }, ...overrides }
  const auth = Object.fromEntries(Object.entries(values).map(([method, value]) => [method, async (args: unknown) => { calls.push({ method, args }); return value }])) as unknown as FlowDependencies["auth"]
  const deps: FlowDependencies = { auth, bootstrap: async u => { calls.push({ method: "bootstrap", args: u.id }); return bootstrap }, callbackUrl: (kind, next) => `https://preview.example.test/${kind}?next=${encodeURIComponent(next || "/")}` }
  return { deps, calls }
}
const input = { email: "a@example.test", password: "  Exact passw0rd  ", next: "/?q=chairs#result-2" }

test("email signup without session yields confirmation only, never workspace or password state", async () => {
  const { deps, calls } = adapter()
  const result = await runCustomerFlow("signup", input, deps)
  assert.equal(result.state.status, "confirmation")
  assert.equal(result.redirect, undefined)
  assert.equal(calls.filter(c => c.method === "bootstrap").length, 0)
  assert.ok(!JSON.stringify(result.state).includes(input.password))
  assert.equal((calls.find(c => c.method === "signUp")!.args as { password: string }).password, input.password)
})
test("duplicate email signup and recovery retain generic responses; immediate signup session is not accepted", async () => {
  const duplicate = adapter({ signUp: { data: { session: null }, error: { code: "user_already_exists" } } })
  const normal = adapter()
  const a = await runCustomerFlow("signup", input, duplicate.deps)
  const b = await runCustomerFlow("signup", input, normal.deps)
  assert.equal(a.state.message, b.state.message)
  const existing = adapter({ signUp: { data: { session: {} }, error: null } })
  assert.equal((await runCustomerFlow("signup", input, existing.deps)).state.status, "unavailable")
  assert.ok(existing.calls.some(c => c.method === "signOut"))
  assert.equal(existing.calls.some(c => c.method === "bootstrap"), false)
  const missing = adapter({ resetPasswordForEmail: { error: { code: "user_not_found" } } })
  assert.equal((await runCustomerFlow("forgot", input, missing.deps)).state.message, (await runCustomerFlow("forgot", input, normal.deps)).state.message)
})
test("signup explains the password policy instead of a generic failure", async () => {
  const weak = adapter({ signUp: { data: { session: null }, error: { code: "weak_password", status: 422 } } })
  const result = await runCustomerFlow("signup", input, weak.deps)
  assert.equal(result.state.status, "error")
  assert.match(result.state.message, /uppercase and lowercase letters and a number/)
  const local = adapter()
  assert.match((await runCustomerFlow("signup", { ...input, password: "password1" }, local.deps)).state.message, /uppercase/)
  assert.equal(local.calls.length, 0)
})
test("password sign-in verifies fresh identity before bootstrapping and preserves safe original destination", async () => {
  const { deps, calls } = adapter()
  assert.equal((await runCustomerFlow("signin", input, deps)).redirect, input.next)
  assert.deepEqual(calls.map(c => c.method), ["signInWithPassword", "getUser", "bootstrap"])
  const expired = adapter({ getUser: { data: { user: null }, error: { code: "user_not_found" } } })
  assert.equal((await finishCustomerLogin(expired.deps, "/")).state.status, "error")
  assert.equal(expired.calls.some(c => c.method === "bootstrap"), false)
  const unverified = adapter({ getUser: { data: { user: { ...user, email_confirmed_at: null } }, error: null } })
  assert.equal((await finishCustomerLogin(unverified.deps, "/")).state.status, "error")
  assert.equal(unverified.calls.some(c => c.method === "bootstrap"), false)
  const unconfirmed = adapter({ signInWithPassword: { error: { code: "email_not_confirmed" } } })
  assert.equal((await runCustomerFlow("signin", input, unconfirmed.deps)).state.status, "confirmation")
})
test("workspace failure is retryable without signing out the verified customer", async () => {
  const { deps, calls } = adapter({}, false)
  assert.equal((await runCustomerFlow("signin", input, deps)).state.status, "unavailable")
  assert.equal(calls.some(c => c.method === "signOut"), false)
  deps.bootstrap = async () => true
  assert.equal((await runCustomerFlow("retry", input, deps)).redirect, input.next)
})
test("resend handles provider errors/rate limits and sanitizes returned states", async () => {
  const limited = adapter({ resend: { error: { status: 429 } } })
  assert.match((await runCustomerFlow("resend", input, limited.deps)).state.message, /Wait a minute/)
  const failed = adapter({ resend: { error: { code: "smtp_failed", message: "sensitive upstream info" } } })
  const result = await runCustomerFlow("resend", input, failed.deps)
  assert.equal(result.state.status, "error")
  assert.ok(!JSON.stringify(result).includes("sensitive upstream"))
  const good = adapter()
  assert.ok((await runCustomerFlow("resend", input, good.deps)).state.resendAfter! > Date.now())
})
test("Google uses only its customer callback and never an admin claim", async () => {
  const { deps, calls } = adapter()
  assert.equal((await runCustomerFlow("google", input, deps)).redirect, "https://provider.example.test/oauth")
  const oauth = calls.find(c => c.method === "signInWithOAuth")!.args as { provider: string; options: { redirectTo: string; scopes: string } }
  assert.equal(oauth.provider, "google")
  assert.match(oauth.options.redirectTo, /^https:\/\/preview.example.test\/oauth/)
  assert.equal(oauth.options.scopes, "openid email profile")
  assert.equal((await completeCustomerCallback(new URL("https://preview.example.test/auth/customer/callback?code=one&next=%2Fadmin"), deps)).redirect, "/")
  assert.deepEqual(calls.slice(1).map(c => c.method), ["exchangeCodeForSession", "getUser", "bootstrap"])
})
test("Facebook uses the same customer callback, keeps Supabase's default email scope and bootstraps like Google", async () => {
  const { deps, calls } = adapter()
  const result = await runCustomerFlow("facebook", input, deps)
  assert.equal(result.redirect, "https://provider.example.test/oauth")
  assert.equal(result.state.message, "Continuing to Facebook.")
  const oauth = calls.find(c => c.method === "signInWithOAuth")!.args as { provider: string; options: { redirectTo: string; scopes?: string; skipBrowserRedirect: boolean } }
  assert.equal(oauth.provider, "facebook")
  assert.match(oauth.options.redirectTo, /^https:\/\/preview.example.test\/oauth\?next=/)
  assert.equal(oauth.options.scopes, undefined)
  assert.equal(oauth.options.skipBrowserRedirect, true)
  const unavailable = adapter({ signInWithOAuth: { data: { url: null }, error: { code: "validation_failed" } } })
  assert.equal((await runCustomerFlow("facebook", input, unavailable.deps)).state.message, "Facebook sign-in is unavailable. Try email and password.")
  assert.equal((await completeCustomerCallback(new URL("https://preview.example.test/auth/customer/callback?code=one&next=%2Fworkspace"), deps)).redirect, "/workspace")
  assert.deepEqual(calls.slice(1).map(c => c.method), ["exchangeCodeForSession", "getUser", "bootstrap"])
})
test("OAuth failure reasons separate a missing provider email from cancellation without echoing details", () => {
  const at = (query: string) => oauthFailureReason(new URL("https://preview.example.test/auth/customer/callback" + query))
  assert.equal(at("?error=server_error&error_description=Error+getting+user+email+from+external+provider"), "email")
  assert.equal(at("?error=access_denied&error_description=Permissions+error"), "cancelled")
  assert.equal(at("?error=server_error&error_description=Unable+to+exchange+external+code"), null)
  assert.equal(at("?code=one"), null)
  assert.equal(at(""), null)
})
test("OAuth cancellation/malformed/expired callbacks do not bootstrap or echo auth query data", async () => {
  for (const query of ["?error=access_denied&error_description=private", "", "?next=//evil.test"]) {
    const { deps, calls } = adapter()
    const result = await completeCustomerCallback(new URL("https://preview.example.test/auth/customer/callback" + query), deps)
    assert.equal(result.state.status, "error")
    assert.equal(calls.length, 0)
    assert.ok(!JSON.stringify(result).includes("private"))
  }
  const { deps, calls } = adapter({ exchangeCodeForSession: { error: { code: "expired" } } })
  assert.equal((await completeCustomerCallback(new URL("https://preview.example.test/auth/customer/callback?code=expired"), deps)).state.status, "error")
  assert.equal(calls.some(c => c.method === "bootstrap"), false)
})
test("confirmation accepts only approved token-hash types, ignoring arbitrary OTP/login methods", () => {
  const token = "a".repeat(64)
  for (const type of ["signup", "recovery", "email_change", "email"]) assert.equal(parseConfirmation(new URL(`https://preview.example.test/auth/confirm?token_hash=${token}&type=${type}`))?.type, type)
  for (const type of ["magiclink", "invite", "sms", "unknown"]) assert.equal(parseConfirmation(new URL(`https://preview.example.test/auth/confirm?token_hash=${token}&type=${type}`)), null)
  // Server clients use the PKCE flow, so Supabase prefixes email token hashes with "pkce_".
  const pkce = `pkce_${"b".repeat(56)}`
  for (const type of ["signup", "recovery"]) assert.equal(parseConfirmation(new URL(`https://preview.example.test/auth/confirm?token_hash=${pkce}&type=${type}`))?.token_hash, pkce)
  for (const token of ["", "abc", "not-hex", "%00", "pkce_", "pkce_abc", "PKCE_" + "b".repeat(56), "pkce_pkce_" + "b".repeat(56), "otp_" + "b".repeat(56)]) assert.equal(parseConfirmation(new URL(`https://preview.example.test/auth/confirm?token_hash=${token}&type=signup`)), null)
})
test("ordinary sign-out uses local scope and safe public redirect", async () => {
  const { deps, calls } = adapter()
  assert.equal((await runCustomerFlow("signout", { next: "//evil.test" }, deps)).redirect, "/")
  assert.deepEqual(calls, [{ method: "signOut", args: { scope: "local" } }])
  const failed = adapter({ signOut: { error: { code: "failed" } } })
  assert.equal((await runCustomerFlow("signout", { next: "/" }, failed.deps)).redirect, undefined)
})

test("email code request creates or signs in through one generic path and links back to the safe destination", async () => {
  const { deps, calls } = adapter()
  const result = await sendCustomerEmailCode({ email: " A@Example.test ", next: "//evil.example" }, deps)
  assert.equal(result.state.status, "sent")
  assert.equal(result.state.email, "a@example.test")
  const args = calls.find(c => c.method === "signInWithOtp")!.args as { email: string; options: { shouldCreateUser: boolean; emailRedirectTo: string } }
  assert.equal(args.email, "a@example.test")
  assert.equal(args.options.shouldCreateUser, true)
  assert.equal(args.options.emailRedirectTo, "https://preview.example.test/email?next=%2F")
  assert.equal(calls.some(c => c.method === "bootstrap"), false)
  const invalid = adapter()
  assert.equal((await sendCustomerEmailCode({ email: "not-an-email", next: "/" }, invalid.deps)).state.status, "error")
  assert.equal(invalid.calls.length, 0)
  const limited = adapter({ signInWithOtp: { data: {}, error: { status: 429 } } })
  assert.match((await sendCustomerEmailCode({ email: "a@example.test", next: "/" }, limited.deps)).state.message, /Too many/)
})
test("email code verification signs in, prepares the workspace and reports whether the account is new", async () => {
  const now = Date.parse("2026-12-09T12:05:00Z")
  const { deps, calls } = adapter()
  const result = await verifyCustomerEmailCode({ email: "a@example.test", code: " 123 456 ", next: "/tenders/ocds-1" }, deps, now)
  assert.equal(result.state.status, "success")
  assert.equal(result.newAccount, true)
  assert.deepEqual(calls.map(c => c.method), ["verifyOtp", "getUser", "bootstrap"])
  assert.deepEqual(calls[0].args, { email: "a@example.test", token: "123456", type: "email" })
  assert.equal((await verifyCustomerEmailCode({ email: "a@example.test", code: "123456", next: "/" }, adapter().deps, now + 3_600_000)).newAccount, false)
  const wrong = adapter({ verifyOtp: { data: { user: null }, error: { code: "otp_expired", status: 403 } } })
  const failed = await verifyCustomerEmailCode({ email: "a@example.test", code: "123456", next: "/" }, wrong.deps, now)
  assert.equal(failed.state.status, "error")
  assert.equal(wrong.calls.some(c => c.method === "bootstrap"), false)
  const malformed = adapter()
  assert.equal((await verifyCustomerEmailCode({ email: "a@example.test", code: "12ab", next: "/" }, malformed.deps)).state.status, "error")
  assert.equal(malformed.calls.length, 0)
  const unverified = adapter({ getUser: { data: { user: { ...user, email_confirmed_at: null } }, error: null } })
  assert.equal((await verifyCustomerEmailCode({ email: "a@example.test", code: "123456", next: "/" }, unverified.deps, now)).state.status, "error")
})
