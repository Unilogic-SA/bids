import "server-only"

import type { ServiceClient } from "@/lib/admin/guard"
import { avatarUrl } from "@/lib/profile/avatar"
import { serviceName } from "./catalogue"
import type { InboxView } from "./admin-inbox"
import type { ServiceMessage } from "./thread"

export type InboxItem = {
  id: string
  slug: string
  service: string
  status: string
  createdAt: string
  activeAt: string
  /** When the customer last did something; the wait for a reply counts from here. */
  customerAt: string
  needsReply: boolean
  unread: boolean
  contactName: string
  companyName: string
  email: string | null
  avatarUrl: string | null
  last: { sender: ServiceMessage["sender"]; kind: ServiceMessage["kind"]; body: string; at: string } | null
}
export type InboxCounts = Record<InboxView, number>
export type Inbox = { items: InboxItem[]; total: number; counts: InboxCounts }

export const INBOX_PAGE_SIZE = 30

/** One page of requests, people waiting for a reply first. Null when it can't be read. Call only behind requireAdminSession. */
export async function loadInbox(service: ServiceClient, filter: { view: InboxView; query: string; page: number }): Promise<Inbox | null> {
  const { data, error } = await service.rpc("admin_list_service_requests", {
    p_view: filter.view,
    p_query: filter.query,
    p_limit: INBOX_PAGE_SIZE,
    p_offset: (filter.page - 1) * INBOX_PAGE_SIZE,
  })
  if (error || !data) {
    console.error("service_inbox_failed", { code: error?.code ?? "no_data" })
    return null
  }
  const raw = data as Omit<Inbox, "items"> & { items: (Omit<InboxItem, "service" | "avatarUrl"> & { avatarPath: string | null })[] }
  return {
    ...raw,
    items: raw.items.map(({ avatarPath, ...item }) => ({ ...item, service: serviceName(item.slug), avatarUrl: avatarUrl(avatarPath) })),
  }
}

/** Requests waiting for the team's reply, for the sidebar and Home. Null when it can't be read. */
export async function countNeedingReply(service: ServiceClient) {
  const { data, error } = await service.rpc("admin_list_service_requests", { p_view: "reply", p_query: "", p_limit: 1, p_offset: 0 })
  return error || !data ? null : ((data as Inbox).counts.reply ?? 0)
}

export type RequestContext = {
  userId: string
  email: string | null
  displayName: string | null
  avatarUrl: string | null
  joinedAt: string | null
  /** Only on older requests; the form no longer asks for one. */
  phone: string
  adminNote: string
  needsReply: boolean
  workspace: { id: string; name: string | null } | null
  others: { id: string; slug: string; status: string; createdAt: string }[]
}

/** Who is behind a request, for the team only. */
export async function loadRequestContext(service: ServiceClient, requestId: string): Promise<RequestContext | null> {
  const { data, error } = await service.rpc("admin_service_request", { p_request_id: requestId })
  if (error) throw new Error(`admin_service_request ${error.code}`)
  if (!data) return null
  const { avatarPath, ...context } = data as Omit<RequestContext, "avatarUrl"> & { avatarPath: string | null }
  return { ...context, avatarUrl: avatarUrl(avatarPath) }
}
