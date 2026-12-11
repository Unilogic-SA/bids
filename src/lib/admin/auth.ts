import "server-only"

import { cache } from "react"
import type { User } from "@supabase/supabase-js"
import { redirect } from "next/navigation"

import {
  createServerAuthClient,
  createServiceRoleClient,
  hasSupabasePublicConfig,
  hasSupabaseServiceRoleConfig,
} from "@/lib/supabase/server"
import {
  ADMIN_HOME_PATH,
  ADMIN_LOGIN_PATH,
  getSafeAdminNextPath,
} from "@/lib/admin/redirects"
import {
  type AdminAccessReason,
  amrIncludesPassword,
  amrIncludesTotp,
  decideAdminAccess,
} from "@/lib/admin/access"

export { ADMIN_HOME_PATH, ADMIN_LOGIN_PATH, getSafeAdminNextPath }

type AdminUserRow = {
  email: string
  user_id: string | null
  role: "owner" | "admin"
}

export type AdminSession = {
  user: User
  admin: AdminUserRow
}

export type AdminAccess =
  | { ok: true; session: AdminSession }
  | { ok: false; reason: AdminAccessReason; user: User | null }

/**
 * Every admin page calls this with its own path, so a sign-in or a code
 * step returns to the page that was asked for.
 */
export async function requireAdminSession(path: string = ADMIN_HOME_PATH): Promise<AdminSession> {
  const access = await getAdminAccess()

  if (!access.ok) {
    redirect(`${ADMIN_LOGIN_PATH}?next=${encodeURIComponent(getSafeAdminNextPath(path))}`)
  }

  return access.session
}

/** The admin session only when it has passed the authenticator code (aal2). */
export async function getAdminSession(): Promise<AdminSession | null> {
  const access = await getAdminAccess()
  return access.ok ? access.session : null
}

// Layout and page share one verified read per server render, never across requests.
export const getAdminAccess = cache(async (): Promise<AdminAccess> => {
  if (!hasSupabasePublicConfig() || !hasSupabaseServiceRoleConfig()) {
    return { ok: false, reason: "signed-out", user: null }
  }

  const supabase = await createServerAuthClient()
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  if (error || !user?.email) return { ok: false, reason: "signed-out", user: null }

  const admin = await getAllowedAdminUser(user)
  if (!admin) return { ok: false, reason: "not-admin", user }

  const { data: claimsData } = await supabase.auth.getClaims().catch(() => ({ data: null }))
  const claims = claimsData?.claims
  const sameUser = claims?.sub === user.id
  const decision = decideAdminAccess({
    signedIn: true,
    isAdmin: true,
    aal: sameUser ? claims?.aal : null,
    verifiedFactorCount: countVerifiedTotpFactors(user),
    signedInWithPassword: sameUser && amrIncludesPassword(claims?.amr),
    passedTotp: sameUser && amrIncludesTotp(claims?.amr),
  })

  return decision.ok ? { ok: true, session: { user, admin } } : { ok: false, reason: decision.reason, user }
})

export function countVerifiedTotpFactors(user: Pick<User, "factors">) {
  return (user.factors ?? []).filter((factor) => factor.factor_type === "totp" && factor.status === "verified").length
}

export async function getAllowedAdminUser(
  user: Pick<User, "id" | "email">
): Promise<AdminUserRow | null> {
  const email = normalizeAdminEmail(user.email)
  if (!email || !hasSupabaseServiceRoleConfig()) return null

  const service = createServiceRoleClient()
  const { data, error } = await service
    .from("admin_users")
    .select("email,user_id,role")
    .eq("email", email)
    .maybeSingle()

  if (error || !data) return null

  const admin = data as AdminUserRow
  if (admin.user_id && admin.user_id !== user.id) return null

  return admin
}

export async function isAdminEmailAllowed(email: string) {
  const normalizedEmail = normalizeAdminEmail(email)
  if (!normalizedEmail || !hasSupabaseServiceRoleConfig()) return false

  const service = createServiceRoleClient()
  const { data, error } = await service
    .from("admin_users")
    .select("email")
    .eq("email", normalizedEmail)
    .maybeSingle()

  return !error && Boolean(data)
}

export async function claimAdminUser(user: Pick<User, "id" | "email">) {
  const admin = await getAllowedAdminUser(user)
  if (!admin || admin.user_id) return Boolean(admin)

  const service = createServiceRoleClient()
  const { data, error } = await service
    .from("admin_users")
    .update({ user_id: user.id })
    .eq("email", admin.email)
    .is("user_id", null)
    .select("user_id")
    .maybeSingle()

  return !error && data?.user_id === user.id
}

export function normalizeAdminEmail(email?: string | null) {
  return email?.trim().toLowerCase() || null
}
