"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { normalizeTotpCode } from "@/lib/admin/access"
import {
  ADMIN_HOME_PATH,
  ADMIN_LOGIN_PATH,
  claimAdminUser,
  getAdminAccess,
  getSafeAdminNextPath,
  isAdminEmailAllowed,
  normalizeAdminEmail,
} from "@/lib/admin/auth"
import { writeAdminAuditEvent } from "@/lib/admin/guard"
import {
  createServerAuthClient,
  createServiceRoleClient,
  hasSupabasePublicConfig,
  hasSupabaseServiceRoleConfig,
} from "@/lib/supabase/server"

export type AdminLoginState = {
  status: "idle" | "error"
  message: string
  email: string
}

const WRONG_PASSWORD = "The email or password is incorrect."

export async function signInAdmin(
  _state: AdminLoginState,
  formData: FormData
): Promise<AdminLoginState> {
  const email = normalizeAdminEmail(String(formData.get("email") || ""))
  const password = String(formData.get("password") || "")
  const next = getSafeAdminNextPath(
    String(formData.get("next") || ADMIN_HOME_PATH)
  )

  if (!email || !password) {
    return {
      status: "error",
      message: "Enter your email address and password.",
      email: email || "",
    }
  }

  if (!hasSupabasePublicConfig() || !hasSupabaseServiceRoleConfig()) {
    return {
      status: "error",
      message: "Sign-in isn't available right now.",
      email,
    }
  }

  const allowed = await isAdminEmailAllowed(email)
  if (!allowed) {
    return { status: "error", message: WRONG_PASSWORD, email }
  }

  const supabase = await createServerAuthClient()
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  })

  if (error || !data.user?.email) {
    await supabase.auth.signOut()
    return { status: "error", message: WRONG_PASSWORD, email }
  }

  const claimed = await claimAdminUser(data.user)
  if (!claimed) {
    await supabase.auth.signOut()
    return { status: "error", message: WRONG_PASSWORD, email }
  }

  // The password is step one; the login page now asks for the code.
  redirect(loginPath(next))
}

export async function signOutAdmin() {
  const supabase = await createServerAuthClient()
  await supabase.auth.signOut()
  redirect(ADMIN_LOGIN_PATH)
}

export type AdminFactorSetup =
  | { ok: true; factorId: string; qrCode: string; secret: string }
  | { ok: false; message: string }

export type AdminCodeResult = { ok: true } | { ok: false; message: string }

const SIGN_IN_AGAIN = "Your sign-in has ended. Reload the page and sign in again."
const WRONG_CODE = "That code didn't work. Use the newest code in your authenticator app."

/**
 * Starts an authenticator for the admin account: first-time setup after the
 * password, or another device once the session has passed the code.
 */
export async function startAdminFactorSetup(): Promise<AdminFactorSetup> {
  const access = await getAdminAccess()
  if (!access.ok && access.reason !== "needs-setup") return { ok: false, message: SIGN_IN_AGAIN }

  const supabase = await createServerAuthClient()
  const { data: factors } = await supabase.auth.mfa.listFactors()

  // A setup that was started and never finished would block a new one.
  for (const factor of factors?.all ?? []) {
    if (factor.factor_type === "totp" && factor.status === "unverified") {
      await supabase.auth.mfa.unenroll({ factorId: factor.id })
    }
  }

  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    issuer: "OpenBid admin",
    friendlyName: `Authenticator ${new Date().toISOString().slice(0, 19).replace("T", " ")}`,
  })

  if (error || !data) {
    console.error("admin_factor_enroll_failed", { code: error?.code })
    return { ok: false, message: "The authenticator couldn't be set up. Try again in a minute." }
  }

  return { ok: true, factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret }
}

/** Confirms a new authenticator with its first code. */
export async function confirmAdminFactorSetup(values: { factorId: string; code: string; next?: string }): Promise<AdminCodeResult> {
  const access = await getAdminAccess()
  if (!access.ok && access.reason !== "needs-setup") return { ok: false, message: SIGN_IN_AGAIN }

  const code = normalizeTotpCode(values.code)
  if (!code) return { ok: false, message: "Enter the 6-digit code." }

  const supabase = await createServerAuthClient()
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: values.factorId, code })
  if (error) return { ok: false, message: WRONG_CODE }

  const user = access.ok ? access.session.user : access.user
  if (user) await writeAdminAuditEvent(createServiceRoleClient(), { user }, "admin.factor_add", { targetType: "admin_factor", targetId: values.factorId })
  revalidatePath("/admin", "layout")
  if (values.next !== undefined) redirect(getSafeAdminNextPath(values.next))
  return { ok: true }
}

/** Step two of admin sign-in: the code from any of the admin's authenticators. */
export async function verifyAdminCode(values: { code: string; next: string }): Promise<AdminCodeResult> {
  const next = getSafeAdminNextPath(values.next)
  const access = await getAdminAccess()
  if (access.ok) redirect(next)
  if (access.reason !== "needs-code") return { ok: false, message: SIGN_IN_AGAIN }

  const code = normalizeTotpCode(values.code)
  if (!code) return { ok: false, message: "Enter the 6-digit code." }

  const supabase = await createServerAuthClient()
  const { data: factors } = await supabase.auth.mfa.listFactors()
  let verified = false
  for (const factor of factors?.totp ?? []) {
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code })
    if (!error) {
      verified = true
      break
    }
  }

  if (!verified) return { ok: false, message: WRONG_CODE }
  redirect(next)
}

/** Removes one authenticator, never the last one. */
export async function removeAdminFactor(values: { factorId: string }): Promise<AdminCodeResult> {
  const access = await getAdminAccess()
  if (!access.ok) return { ok: false, message: SIGN_IN_AGAIN }

  const supabase = await createServerAuthClient()
  const { data: factors } = await supabase.auth.mfa.listFactors()
  const verified = factors?.totp ?? []
  if (!verified.some((factor) => factor.id === values.factorId)) return { ok: false, message: "That authenticator was not found." }
  if (verified.length < 2) return { ok: false, message: "Add another authenticator before you remove this one." }

  const { error } = await supabase.auth.mfa.unenroll({ factorId: values.factorId })
  if (error) return { ok: false, message: "The authenticator couldn't be removed. Try again." }

  await writeAdminAuditEvent(createServiceRoleClient(), access.session, "admin.factor_remove", { targetType: "admin_factor", targetId: values.factorId })
  revalidatePath("/admin/security")
  return { ok: true }
}

/** Ends every session of the admin account except this one. */
export async function signOutOtherAdminSessions(): Promise<AdminCodeResult> {
  const access = await getAdminAccess()
  if (!access.ok) return { ok: false, message: SIGN_IN_AGAIN }

  const supabase = await createServerAuthClient()
  const { error } = await supabase.auth.signOut({ scope: "others" })
  if (error) return { ok: false, message: "Other devices couldn't be signed out. Try again." }
  await writeAdminAuditEvent(createServiceRoleClient(), access.session, "admin.sign_out_others", { targetType: "admin_user", targetId: access.session.user.id })
  return { ok: true }
}

function loginPath(next: string) {
  return `${ADMIN_LOGIN_PATH}?next=${encodeURIComponent(next)}`
}
