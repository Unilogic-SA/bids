import { NextResponse, type NextRequest } from "next/server"
import { z } from "zod"
import { ACCOUNT_CACHE_HEADERS } from "@/lib/auth/session"
import { workspaceClient } from "@/lib/workspace/query"
import { DEFAULT_PREFERENCES } from "@/lib/activity/types"

export const dynamic = "force-dynamic"
const scope = z.uuid()
// A bid can carry up to 50 to-dos, each with an assigned and a due reason, so
// one bell row can hold many keys. Matches update_workspace_activity.
const MAX_KEYS = 120
const MAX_BODY = 32768
const mutation = z.discriminatedUnion("type", [
  z.object({ type: z.literal("item"), companyId: scope, bidId: z.uuid(), keys: z.array(z.string().min(1).max(160)).min(1).max(MAX_KEYS), action: z.enum(["read", "dismiss"]) }).strict(),
  z.object({ type: z.literal("all"), companyId: scope, seenAt: z.iso.datetime({ offset: true }) }).strict(),
  z.object({
    type: z.literal("preferences"), companyId: scope,
    changes: z.boolean(), cancellations: z.boolean(), reminders: z.boolean(), briefings: z.boolean(), todos: z.boolean(),
    leadHours: z.union([z.literal(24), z.literal(72), z.literal(168)]),
  }).strict(),
])
function reply(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: ACCOUNT_CACHE_HEADERS })
}
export async function GET(request: NextRequest) {
  const companyId = request.nextUrl.searchParams.get("company") || ""
  const page = z.coerce.number().int().min(1).max(10000).safeParse(request.nextUrl.searchParams.get("page") || "1")
  // "count" feeds the bell without building the list; "preferences" feeds settings.
  const view = z.enum(["inbox", "count", "preferences"]).safeParse(request.nextUrl.searchParams.get("view") || "inbox")
  if (!scope.safeParse(companyId).success || !page.success || !view.success) return reply({ message: "Invalid activity request." }, 400)
  try {
    const client = await workspaceClient(companyId)
    if (!client) return reply({ message: "Workspace unavailable." }, 403)
    if (view.data === "count") {
      // The menu's Services badge comes along, so it needs no request of its own.
      const [{ data, error }, services] = await Promise.all([
        client.supabase.rpc("count_workspace_activity", { p_company_id: companyId }),
        client.supabase.rpc("count_my_service_updates"),
      ])
      if (error) {
        console.warn("Activity count could not be loaded", { code: error.code })
        return reply({ message: "Activity is temporarily unavailable. Please retry." }, 503)
      }
      return reply({ unread: Number(data) || 0, services: Number(services.data) || 0 })
    }
    if (view.data === "preferences") {
      const { data, error } = await client.supabase.from("workspace_activity_preferences")
        .select("changes,cancellations,reminders,briefings,todos,lead_hours")
        .eq("company_id", companyId).eq("user_id", client.user.id).maybeSingle()
      if (error) {
        console.warn("Notification preferences could not be loaded", { code: error.code })
        return reply({ message: "Notification settings are temporarily unavailable. Please retry." }, 503)
      }
      return reply(data ? {
        changes: data.changes, cancellations: data.cancellations, reminders: data.reminders,
        briefings: data.briefings, todos: data.todos, leadHours: data.lead_hours,
      } : DEFAULT_PREFERENCES)
    }
    const { data, error } = await client.supabase.rpc("list_workspace_activity", { p_company_id: companyId, p_page: page.data, p_view: "inbox" })
    if (error) {
      console.warn("Activity could not be loaded", { code: error.code })
      return reply({ message: "Activity is temporarily unavailable. Please retry." }, 503)
    }
    return reply(data)
  } catch {
    return reply({ message: "Activity is temporarily unavailable. Please retry." }, 503)
  }
}
export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin) return reply({ message: "Request not permitted." }, 403)
  if (Number(request.headers.get("content-length") || 0) > MAX_BODY) return reply({ message: "Request too large." }, 413)
  let input: z.infer<typeof mutation>
  try {
    const text = await request.text()
    if (text.length > MAX_BODY) return reply({ message: "Request too large." }, 413)
    const parsed = mutation.safeParse(JSON.parse(text))
    if (!parsed.success) return reply({ message: "Invalid activity update." }, 400)
    input = parsed.data
  } catch { return reply({ message: "Invalid activity update." }, 400) }
  try {
    const client = await workspaceClient(input.companyId)
    if (!client) return reply({ message: "Workspace unavailable." }, 403)
    const result = input.type === "preferences"
      ? await client.supabase.rpc("set_workspace_activity_preferences", {
        p_company_id: input.companyId, p_changes: input.changes, p_cancellations: input.cancellations,
        p_reminders: input.reminders, p_briefings: input.briefings, p_lead_hours: input.leadHours, p_todos: input.todos,
      })
      : input.type === "all"
      ? await client.supabase.rpc("read_all_workspace_activity", { p_company_id: input.companyId, p_seen_at: input.seenAt })
      : await client.supabase.rpc("update_workspace_activity", { p_company_id: input.companyId, p_bid_id: input.bidId, p_keys: input.keys, p_action: input.action })
    if (result.error) return reply({ message: "Activity could not be updated. Please retry." }, result.error.code === "42501" ? 403 : 503)
    return reply({ ok: true })
  } catch { return reply({ message: "Activity could not be updated. Please retry." }, 503) }
}
