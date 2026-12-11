import "server-only"

import type { z } from "zod"

import { type AdminSession, getAdminSession } from "@/lib/admin/auth"
import { ADMIN_ACTION_MARK } from "@/lib/admin/guard-mark"
import { createServiceRoleClient, hasSupabaseServiceRoleConfig } from "@/lib/supabase/server"

export type ServiceClient = ReturnType<typeof createServiceRoleClient>

export type AdminActionContext = {
  session: AdminSession
  service: ServiceClient
}

export type AdminAuditEntry = {
  targetType: string
  targetId?: string | null
  /** Before and after of the fields that changed. Never passwords, codes or tokens. */
  summary?: Record<string, unknown>
  outcome?: "ok" | "failed"
}

/** What a handler returns: the value for the caller, and the audit row to write. */
export type AdminHandlerResult<R> = { result: R; audit: AdminAuditEntry | null }

export type AdminActionFailure = { ok: false; message: string }

export const ADMIN_SESSION_ENDED = "Your admin session has ended. Sign in again."
const SOMETHING_WENT_WRONG = "That didn't work. Please try again."

/**
 * The only way to build an admin write. It checks the admin session at aal2,
 * validates the input with zod, runs the handler with the service-role client
 * and writes one audit row. Server actions can be called directly, so every
 * exported admin action must be built with this (a test checks the mark).
 */
export function adminAction<S extends z.ZodType, R>(
  action: string,
  schema: S,
  handler: (input: z.infer<S>, context: AdminActionContext) => Promise<AdminHandlerResult<R>>
): (input: z.input<S>) => Promise<R | AdminActionFailure> {
  const run = async (raw: z.input<S>): Promise<R | AdminActionFailure> => {
    const session = await getAdminSession()
    if (!session) return { ok: false, message: ADMIN_SESSION_ENDED }

    const parsed = schema.safeParse(raw)
    if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message || "Check the form and try again." }

    const service = createServiceRoleClient()
    let outcome: AdminHandlerResult<R>
    try {
      outcome = await handler(parsed.data, { session, service })
    } catch (error) {
      console.error("admin_action_failed", { action, error: error instanceof Error ? error.message : "unknown" })
      await writeAdminAuditEvent(service, session, action, { targetType: "unknown", outcome: "failed", summary: {} })
      return { ok: false, message: SOMETHING_WENT_WRONG }
    }

    if (outcome.audit) await writeAdminAuditEvent(service, session, action, outcome.audit)
    return outcome.result
  }

  Object.defineProperty(run, ADMIN_ACTION_MARK, { value: action })
  return run
}

/** One audit row when admin opens a customer's content on purpose. */
export async function logAdminView(targetType: string, targetId: string, summary: Record<string, unknown> = {}) {
  const session = await getAdminSession()
  if (!session || !hasSupabaseServiceRoleConfig()) return
  try {
    await writeAdminAuditEvent(createServiceRoleClient(), session, "content.view", { targetType, targetId, summary })
  } catch (error) {
    // Opening the page matters more than the log row; the failure is still visible in logs.
    console.error("admin_view_log_failed", { targetType, message: error instanceof Error ? error.message : "unknown" })
  }
}

export async function writeAdminAuditEvent(
  service: ServiceClient,
  session: Pick<AdminSession, "user">,
  action: string,
  entry: AdminAuditEntry
) {
  const { error } = await service.from("admin_audit_events").insert({
    actor_user_id: session.user.id,
    action,
    target_type: entry.targetType,
    target_id: entry.targetId ?? null,
    outcome: entry.outcome ?? "ok",
    summary: entry.summary ?? {},
  })
  // The change already happened; a missing log row must not hide that from the admin.
  if (error) console.error("admin_audit_write_failed", { action, code: error.code })
}
