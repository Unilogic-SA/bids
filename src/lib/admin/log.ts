import "server-only"

import { createServiceRoleClient, hasSupabaseServiceRoleConfig } from "@/lib/supabase/server"

export type AdminLogEvent = {
  id: string
  createdAt: string
  action: string
  targetType: string
  targetId: string | null
  outcome: "ok" | "failed"
}

const LIMIT = 200
/** Recorded when a customer's content is opened. Nothing changed. */
const VIEW_ACTIONS = ["content.view", "service_request.file_open"]

/** The newest admin events. Without an `action`, `views` adds the ones that only opened something. Call only behind requireAdminSession. */
export async function listAdminEvents(filter: { action?: string | null; targetType?: string; targetId?: string; views?: boolean } = {}): Promise<{ events: AdminLogEvent[]; actions: string[]; failed: boolean }> {
  if (!hasSupabaseServiceRoleConfig()) return { events: [], actions: [], failed: true }
  const service = createServiceRoleClient()
  let query = service
    .from("admin_audit_events")
    .select("id,created_at,action,target_type,target_id,outcome")
    .order("created_at", { ascending: false })
    .limit(LIMIT)
  if (filter.action) query = query.eq("action", filter.action)
  else if (!filter.views) query = query.not("action", "in", `(${VIEW_ACTIONS.join(",")})`)
  if (filter.targetType) query = query.eq("target_type", filter.targetType)
  if (filter.targetId) query = query.eq("target_id", filter.targetId)

  const [{ data, error }, actionsResult] = await Promise.all([
    query,
    service.from("admin_audit_events").select("action").order("created_at", { ascending: false }).limit(1000),
  ])
  if (error) return { events: [], actions: [], failed: true }

  const actions = [...new Set((actionsResult.data ?? []).map((row) => row.action as string))].sort()
  return {
    events: (data ?? []).map((row) => ({
      id: row.id as string,
      createdAt: row.created_at as string,
      action: row.action as string,
      targetType: row.target_type as string,
      targetId: (row.target_id as string | null) ?? null,
      outcome: row.outcome as "ok" | "failed",
    })),
    actions,
    failed: false,
  }
}
