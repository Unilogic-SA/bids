import { z } from "zod"

/** Pure rules for the People pages, shared by the pages, actions and tests. */

export const PEOPLE_PAGE_SIZE = 50
/** Supabase has no "forever"; a hundred years is the usual stand-in. */
export const SUSPEND_DURATION = "876000h"
export const RESTORE_DURATION = "none"

export function parsePeopleQuery(value: string | string[] | undefined) {
  const raw = Array.isArray(value) ? value[0] : value
  return (raw ?? "").trim().slice(0, 100)
}

export function parsePage(value: string | string[] | undefined) {
  const raw = Number(Array.isArray(value) ? value[0] : value)
  return Number.isInteger(raw) && raw >= 1 && raw <= 1000 ? raw : 1
}

export function isSuspended(bannedUntil: string | null, now = new Date()) {
  return bannedUntil !== null && new Date(bannedUntil).getTime() > now.getTime()
}

/** Why this account can't be suspended, or null when it can. */
export function suspendProblem({ actorId, targetId, targetIsAdmin }: { actorId: string; targetId: string; targetIsAdmin: boolean }) {
  if (actorId === targetId) return "You can't suspend your own account."
  if (targetIsAdmin) return "Admin accounts can't be suspended here. Remove them from the admin list first."
  return null
}

export const displayNameInput = z
  .string()
  .max(100, "Keep the name under 100 characters.")
  .transform((value) => value.trim())
  .refine((value) => !/[<>]/.test(value), "Remove < and >")

export const suspendReasonInput = z
  .string()
  .trim()
  .min(1, "Say why the account is suspended.")
  .max(500, "Keep the reason under 500 characters.")

const timestamp = z.string().nullable()

export const personListRowSchema = z.object({
  user_id: z.uuid(),
  email: z.string().nullable(),
  display_name: z.string().nullable(),
  created_at: z.string(),
  last_sign_in_at: timestamp,
  banned_until: timestamp,
  workspace_count: z.number(),
  total_count: z.union([z.number(), z.string()]).transform(Number),
})
export type PersonListRow = z.infer<typeof personListRowSchema>

export const personSchema = z.object({
  id: z.uuid(),
  email: z.string().nullable(),
  email_confirmed_at: timestamp,
  created_at: z.string(),
  last_sign_in_at: timestamp,
  banned_until: timestamp,
  display_name: z.string().nullable(),
  is_admin: z.boolean(),
  sign_in_methods: z.array(z.string()),
  workspaces: z.array(
    z.object({ id: z.uuid(), name: z.string().nullable(), role: z.string(), joined_at: z.string(), member_count: z.number() })
  ),
  requests: z.array(z.object({ id: z.uuid(), service_slug: z.string(), status: z.string(), created_at: z.string() })),
})
export type Person = z.infer<typeof personSchema>

const METHOD_LABELS: Record<string, string> = { email: "Email and password or email link", google: "Google", facebook: "Facebook" }

export function signInMethodLabel(provider: string) {
  return METHOD_LABELS[provider] ?? provider.charAt(0).toUpperCase() + provider.slice(1)
}
