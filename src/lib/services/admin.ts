import "server-only"

import { createServiceRoleClient, hasSupabaseServiceRoleConfig } from "@/lib/supabase/server"
import { findService } from "./catalogue"
import { invitationSendFilter, statusesFor, type RequestFilters } from "./request-filters"

export const SERVICE_REQUEST_STATUSES = [
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "in_progress", label: "In progress" },
  { value: "waiting_on_customer", label: "Waiting on customer" },
  { value: "done", label: "Done" },
  { value: "closed", label: "Closed" },
] as const
export type ServiceRequestStatus = (typeof SERVICE_REQUEST_STATUSES)[number]["value"]
export const isServiceRequestStatus = (value: unknown): value is ServiceRequestStatus =>
  SERVICE_REQUEST_STATUSES.some((status) => status.value === value)

export type AdminServiceRequest = {
  id: string
  createdAt: string
  serviceSlug: string
  serviceName: string
  priceLabel: string
  contactName: string
  phone: string
  companyName: string
  note: string
  email: string
  status: ServiceRequestStatus
  adminNote: string
  userId: string
  workspaceId: string | null
  workspaceName: string | null
}

type Row = {
  id: string
  created_at: string
  user_id: string
  company_id: string | null
  companies: { name: string } | null
  service_slug: string
  price_label: string
  contact_name: string
  phone: string
  company_name: string
  note: string
  status: ServiceRequestStatus
  admin_note: string
}

type ServiceClient = ReturnType<typeof createServiceRoleClient>

const LIMIT = 500
const COLUMNS = "id,created_at,user_id,company_id,companies(name),service_slug,price_label,contact_name,phone,company_name,note,status,admin_note"

/** The one query behind the Requests list and Home's count, so the numbers always agree. */
function requestsMatching(service: ServiceClient, filters: RequestFilters, head = false) {
  let query = head
    ? service.from("service_requests").select("id", { count: "exact", head: true })
    : service.from("service_requests").select(COLUMNS, { count: "exact" })
  const statuses = statusesFor(filters.status)
  if (statuses) query = query.in("status", [...statuses])
  if (filters.service) query = query.eq("service_slug", filters.service)
  return query
}

/** How many requests match, for Home. */
export async function countServiceRequests(service: ServiceClient, filters: RequestFilters) {
  const { count, error } = await requestsMatching(service, filters, true)
  return error ? null : (count ?? 0)
}

/** The customer's sign-in email, read with the service role. Admin pages only. */
export async function customerEmail(service: ServiceClient, userId: string) {
  const { data } = await service.auth.admin.getUserById(userId)
  return data.user?.email ?? ""
}

/** Requests that match the filters, newest first, with the customer's email. Call only behind requireAdminSession. */
export async function listServiceRequests(filters: RequestFilters): Promise<{ requests: AdminServiceRequest[]; total: number; failed: boolean }> {
  if (!hasSupabaseServiceRoleConfig()) return { requests: [], total: 0, failed: true }
  const service = createServiceRoleClient()
  const { data, error, count } = await requestsMatching(service, filters).order("created_at", { ascending: false }).limit(LIMIT)
  if (error || !data) return { requests: [], total: 0, failed: true }
  const rows = data as unknown as Row[]
  const emails = new Map<string, string>()
  await Promise.all(
    [...new Set(rows.map((row) => row.user_id))].map(async (userId) => {
      emails.set(userId, await customerEmail(service, userId).catch(() => ""))
    }),
  )
  const requests = rows.map((row) => ({
    id: row.id,
    createdAt: row.created_at,
    serviceSlug: row.service_slug,
    serviceName: findService(row.service_slug)?.name ?? row.service_slug,
    priceLabel: row.price_label,
    contactName: row.contact_name,
    phone: row.phone,
    companyName: row.company_name,
    note: row.note,
    email: emails.get(row.user_id) ?? "",
    status: row.status,
    adminNote: row.admin_note,
    userId: row.user_id,
    workspaceId: row.company_id,
    workspaceName: row.companies?.name ?? null,
  }))
  return { requests, total: count ?? requests.length, failed: false }
}

export type FailedInvitation = {
  id: string
  company_id: string
  email_normalized: string
  send_status: "sending" | "sent" | "failed" | "unknown"
  send_error_code: string | null
  last_send_attempt_at: string
  expires_at: string
  companies: { name: string } | null
}

/** Pending invitations whose email didn't go out. The list and Home's count share it. */
function failedInvitations(service: ServiceClient, now: Date, head = false) {
  const query = head
    ? service.from("workspace_invitations").select("id", { count: "exact", head: true })
    : service.from("workspace_invitations").select("id,company_id,email_normalized,send_status,send_error_code,last_send_attempt_at,expires_at,companies(name)", { count: "exact" })
  return query.is("accepted_at", null).is("revoked_at", null).gt("expires_at", now.toISOString()).or(invitationSendFilter(now))
}

export async function countFailedInvitations(service: ServiceClient, now = new Date()) {
  const { count, error } = await failedInvitations(service, now, true)
  return error ? null : (count ?? 0)
}

export async function listFailedInvitations(service: ServiceClient, now = new Date()): Promise<{ invitations: FailedInvitation[]; failed: boolean }> {
  const { data, error } = await failedInvitations(service, now).order("last_send_attempt_at", { ascending: false }).limit(100)
  if (error) return { invitations: [], failed: true }
  return { invitations: (data ?? []) as unknown as FailedInvitation[], failed: false }
}
