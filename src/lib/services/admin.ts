import "server-only"

import { createServiceRoleClient, hasSupabaseServiceRoleConfig } from "@/lib/supabase/server"
import { findService, SERVICES } from "./catalogue"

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
}

type Row = {
  id: string
  created_at: string
  user_id: string
  service_slug: string
  price_label: string
  contact_name: string
  phone: string
  company_name: string
  note: string
  status: ServiceRequestStatus
  admin_note: string
}

const LIMIT = 500

/** The customer's sign-in email, read with the service role. Admin pages only. */
export async function customerEmail(service: ReturnType<typeof createServiceRoleClient>, userId: string) {
  const { data } = await service.auth.admin.getUserById(userId)
  return data.user?.email ?? ""
}

/** Every request, newest first, with the customer's email. Call only behind requireAdminSession. */
export async function listServiceRequests(): Promise<{ requests: AdminServiceRequest[]; counts: { slug: string; name: string; count: number }[]; failed: boolean }> {
  if (!hasSupabaseServiceRoleConfig()) return { requests: [], counts: [], failed: true }
  const service = createServiceRoleClient()
  const { data, error } = await service
    .from("service_requests")
    .select("id,created_at,user_id,service_slug,price_label,contact_name,phone,company_name,note,status,admin_note")
    .order("created_at", { ascending: false })
    .limit(LIMIT)
  if (error || !data) return { requests: [], counts: [], failed: true }
  const rows = data as Row[]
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
  }))
  const counts = SERVICES.map((service) => ({
    slug: service.slug,
    name: service.name,
    count: requests.filter((request) => request.serviceSlug === service.slug).length,
  }))
  return { requests, counts, failed: false }
}
