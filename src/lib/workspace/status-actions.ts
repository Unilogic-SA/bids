"use server"
import { z } from "zod"
import { VERSION_CONFLICT } from "@/lib/supabase/errors"
import { workspaceClient } from "./query"
import { readStatuses, sortStatuses, statusSchemas, type Status, type StatusKind, type StatusList } from "./statuses"

export type SaveStatusesResult =
  | { ok: true; list: StatusList }
  | { ok: false; message: string; /** The list someone else saved first. */ latest?: StatusList }

const failed = { ok: false as const, message: "Your statuses could not be saved. Try again." }

/** Saves the workspace's own list. Bids or to-dos on a removed status move to the next one in its part of the list. */
export async function saveStatuses(companyId: string, kind: StatusKind, statuses: Status[], version: number): Promise<SaveStatusesResult> {
  if (kind !== "bid" && kind !== "todo") return failed
  const parsed = statusSchemas[kind].safeParse(statuses)
  if (!parsed.success || !Number.isInteger(version)) return { ok: false, message: parsed.error?.issues[0].message ?? failed.message }
  try {
    const client = await workspaceClient(companyId)
    if (!client) return { ok: false, message: "Your account changed. Sign in and try again." }
    const { data, error } = await client.supabase.rpc("save_workspace_statuses", {
      p_company_id: client.companyId,
      p_kind: kind,
      p_statuses: sortStatuses(kind, parsed.data as Status[]),
      p_version: version
    })
    if (error?.code === VERSION_CONFLICT) {
      const { data: rows } = await client.supabase.from("workspace_statuses").select("kind,statuses,version").eq("company_id", client.companyId)
      return { ok: false, message: "Someone else just changed these statuses.", latest: readStatuses(rows ?? [])[kind] }
    }
    return error ? failed : { ok: true, list: data as StatusList }
  } catch {
    return failed
  }
}

const people = z.array(z.uuid()).max(50)
export type AssignResult = { ok: true } | { ok: false; message: string }
/** Puts people on bids, or takes them off. The database checks they are in the workspace. */
export async function assignBids(companyId: string, bidIds: string[], add: string[], remove: string[]): Promise<AssignResult> {
  const parsed = z.object({ bidIds: people.min(1), add: people, remove: people }).safeParse({ bidIds, add, remove })
  const refused: AssignResult = { ok: false, message: "That could not be saved. Try again." }
  if (!parsed.success) return refused
  try {
    const client = await workspaceClient(companyId)
    if (!client) return { ok: false, message: "Your account changed. Sign in and try again." }
    const { error } = await client.supabase.rpc("set_workspace_bid_assignees", {
      p_company_id: client.companyId,
      p_bid_ids: parsed.data.bidIds,
      p_add: parsed.data.add,
      p_remove: parsed.data.remove
    })
    if (!error) return { ok: true }
    return error.code === "22023" ? { ok: false, message: "Choose someone in this workspace." } : error.code === "P0002" ? { ok: false, message: "That bid is no longer available." } : refused
  } catch {
    return refused
  }
}
