/**
 * Who may open /admin, decided from facts the server already verified.
 * Kept free of Supabase and Next imports so the rules can be unit tested.
 *
 * - signed-out: no session at all.
 * - not-admin: a session, but not the admin account.
 * - needs-password: the admin account has no authenticator yet and this
 *   session came from Google or an emailed code. First-time setup is only
 *   offered after the admin password, so a customer-style sign-in can never
 *   enrol its own factor.
 * - needs-setup: the admin signed in with the password and has no
 *   authenticator yet.
 * - needs-code: the admin has an authenticator and this session has not
 *   passed it (assurance level aal1).
 */
export type AdminAccessReason =
  | "signed-out"
  | "not-admin"
  | "needs-password"
  | "needs-setup"
  | "needs-code"

export type AdminAccessDecision = { ok: true } | { ok: false; reason: AdminAccessReason }

export type AdminAccessFacts = {
  signedIn: boolean
  isAdmin: boolean
  aal: string | null | undefined
  verifiedFactorCount: number
  signedInWithPassword: boolean
}

export function decideAdminAccess(facts: AdminAccessFacts): AdminAccessDecision {
  if (!facts.signedIn) return { ok: false, reason: "signed-out" }
  if (!facts.isAdmin) return { ok: false, reason: "not-admin" }
  if (facts.aal === "aal2" && facts.verifiedFactorCount > 0) return { ok: true }
  if (facts.verifiedFactorCount > 0) return { ok: false, reason: "needs-code" }
  if (facts.signedInWithPassword) return { ok: false, reason: "needs-setup" }
  return { ok: false, reason: "needs-password" }
}

/** True when the session's sign-in methods (the JWT's amr claim) include the password. */
export function amrIncludesPassword(amr: unknown): boolean {
  if (!Array.isArray(amr)) return false
  return amr.some((entry) => {
    if (typeof entry === "string") return entry === "password"
    if (entry && typeof entry === "object" && "method" in entry) return (entry as { method?: unknown }).method === "password"
    return false
  })
}

/** A 6-digit authenticator code, with spaces people paste from apps removed. */
export function normalizeTotpCode(value: unknown): string | null {
  if (typeof value !== "string") return null
  const code = value.replace(/\s+/g, "")
  return /^\d{6}$/.test(code) ? code : null
}
