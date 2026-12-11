import "server-only"

import type { ServiceClient } from "@/lib/admin/guard"
import { PEOPLE_PAGE_SIZE, personListRowSchema, personSchema, type Person, type PersonListRow } from "./people-rules"

/** One page of accounts, newest first. Call only behind requireAdminSession. */
export async function listPeople(service: ServiceClient, query: string, page: number): Promise<{ people: PersonListRow[]; total: number; failed: boolean }> {
  const { data, error } = await service.rpc("admin_list_people", { p_query: query, p_limit: PEOPLE_PAGE_SIZE, p_offset: (page - 1) * PEOPLE_PAGE_SIZE })
  if (error) {
    console.error("admin_list_people_failed", { code: error.code })
    return { people: [], total: 0, failed: true }
  }
  const parsed = personListRowSchema.array().safeParse(data ?? [])
  if (!parsed.success) return { people: [], total: 0, failed: true }
  return { people: parsed.data, total: parsed.data[0]?.total_count ?? 0, failed: false }
}

/** One account's details, or null when there is no such account. */
export async function loadPerson(service: ServiceClient, userId: string): Promise<{ person: Person | null; failed: boolean }> {
  const { data, error } = await service.rpc("admin_person", { p_user_id: userId })
  if (error) {
    console.error("admin_person_failed", { code: error.code })
    return { person: null, failed: true }
  }
  if (data === null) return { person: null, failed: false }
  const parsed = personSchema.safeParse(data)
  return parsed.success ? { person: parsed.data, failed: false } : { person: null, failed: true }
}

/** The reason given the last time this account was suspended, if any. */
export async function lastSuspendReason(service: ServiceClient, userId: string): Promise<string | null> {
  const { data } = await service
    .from("admin_audit_events")
    .select("summary")
    .eq("action", "person.suspend")
    .eq("target_type", "person")
    .eq("target_id", userId)
    .eq("outcome", "ok")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle()
  const reason = (data?.summary as { reason?: unknown } | undefined)?.reason
  return typeof reason === "string" ? reason : null
}
