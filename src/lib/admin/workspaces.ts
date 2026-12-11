import "server-only"

import type { ServiceClient } from "@/lib/admin/guard"
import { WORKSPACES_PAGE_SIZE, workspaceListRowSchema, workspaceSchema, type AdminWorkspace, type WorkspaceListRow } from "./workspaces-rules"

/** One page of workspaces, newest first. Call only behind requireAdminSession. */
export async function listWorkspaces(service: ServiceClient, query: string, page: number): Promise<{ workspaces: WorkspaceListRow[]; total: number; failed: boolean }> {
  const { data, error } = await service.rpc("admin_list_workspaces", { p_query: query, p_limit: WORKSPACES_PAGE_SIZE, p_offset: (page - 1) * WORKSPACES_PAGE_SIZE })
  if (error) {
    console.error("admin_list_workspaces_failed", { code: error.code })
    return { workspaces: [], total: 0, failed: true }
  }
  const parsed = workspaceListRowSchema.array().safeParse(data ?? [])
  if (!parsed.success) return { workspaces: [], total: 0, failed: true }
  return { workspaces: parsed.data, total: parsed.data[0]?.total_count ?? 0, failed: false }
}

/** One workspace's team, invitations and counts, or null when there is no such workspace. */
export async function loadWorkspace(service: ServiceClient, companyId: string): Promise<{ workspace: AdminWorkspace | null; failed: boolean }> {
  const { data, error } = await service.rpc("admin_workspace", { p_company_id: companyId })
  if (error) {
    console.error("admin_workspace_failed", { code: error.code })
    return { workspace: null, failed: true }
  }
  if (data === null) return { workspace: null, failed: false }
  const parsed = workspaceSchema.safeParse(data)
  return parsed.success ? { workspace: parsed.data, failed: false } : { workspace: null, failed: true }
}
