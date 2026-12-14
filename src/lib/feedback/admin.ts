import "server-only"

import type { ServiceClient } from "@/lib/admin/guard"
import { avatarUrl } from "@/lib/profile/avatar"
import type { FeedbackView } from "./feedback"

export type FeedbackItem = {
  id: string
  createdAt: string
  message: string
  page: string | null
  doneAt: string | null
  person: { id: string; name: string; avatarUrl: string | null } | null
  workspace: { id: string; name: string } | null
}
export const FEEDBACK_PAGE_SIZE = 30

/** How much feedback nobody has dealt with yet. Null when it can't be read. */
export async function countNewFeedback(service: ServiceClient) {
  const { count, error } = await service.from("feedback").select("id", { count: "exact", head: true }).is("done_at", null)
  return error ? null : (count ?? 0)
}

/** One page of feedback, newest first. Null when it can't be read. Call only behind requireAdminSession. */
export async function loadFeedback(service: ServiceClient, view: FeedbackView, page: number): Promise<{ items: FeedbackItem[]; total: number } | null> {
  const from = (page - 1) * FEEDBACK_PAGE_SIZE
  const list = service.from("feedback").select("id,created_at,message,page,done_at,user_id,company_id,companies(name)", { count: "exact" })
  const { data, count, error } = await (view === "done" ? list.not("done_at", "is", null) : list.is("done_at", null))
    .order("created_at", { ascending: false })
    .order("id")
    .range(from, from + FEEDBACK_PAGE_SIZE - 1)
  if (error || !data) {
    console.error("feedback_list_failed", { code: error?.code ?? "no_data" })
    return null
  }
  const people = [...new Set(data.flatMap((row) => (row.user_id ? [row.user_id as string] : [])))]
  const profiles = people.length ? await service.from("profiles").select("user_id,display_name,avatar_path").in("user_id", people) : null
  return {
    total: count ?? data.length,
    items: data.map((row) => {
      const profile = profiles?.data?.find((candidate) => candidate.user_id === row.user_id)
      const company = row.companies as unknown as { name: string | null } | null
      return {
        id: row.id as string,
        createdAt: row.created_at as string,
        message: row.message as string,
        page: row.page as string | null,
        doneAt: row.done_at as string | null,
        person: row.user_id
          ? { id: row.user_id as string, name: (profile?.display_name as string | null)?.trim() || company?.name?.trim() || "Customer", avatarUrl: avatarUrl(profile?.avatar_path as string | null) }
          : null,
        workspace: row.company_id ? { id: row.company_id as string, name: company?.name?.trim() || "Workspace" } : null
      }
    })
  }
}
