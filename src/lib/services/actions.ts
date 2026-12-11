"use server"

import { z } from "zod"

import { isVerifiedCustomer } from "@/lib/auth/workspace"
import { sendResendEmail } from "@/lib/email/resend"
import { absoluteUrl } from "@/lib/seo"
import { createServerAuthClient, hasSupabasePublicConfig } from "@/lib/supabase/server"
import { servicePath } from "./catalogue"
import { customerRequestEmail, servicesFrom, servicesInbox, teamRequestEmail, type ServiceRequestEmailInput } from "./emails"
import {
  parseServiceRequest,
  SERVICE_REQUEST_HOURLY_LIMIT,
  type ServiceRequestInput,
  type ServiceRequestPrefill,
  type ServiceRequestResult,
} from "./request"

const unavailable: ServiceRequestResult = {
  ok: false,
  code: "unavailable",
  message: "Your request could not be sent. Please try again.",
}
const rateLimited: ServiceRequestResult = {
  ok: false,
  code: "rate_limited",
  message: "You've sent several requests in the last hour. We'll be in touch about those first; try again later.",
}
const signedOut: ServiceRequestResult = {
  ok: false,
  code: "unauthorized",
  message: "Sign in to send your request.",
}

async function verifiedCustomer() {
  if (!hasSupabasePublicConfig()) return null
  const supabase = await createServerAuthClient()
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()
  if (error || !isVerifiedCustomer(user)) return null
  return { supabase, user }
}

type Client = NonNullable<Awaited<ReturnType<typeof verifiedCustomer>>>

/** The workspace only if the requester belongs to it; anything else is dropped. */
async function memberCompany(client: Client, companyId: string | null | undefined) {
  if (!companyId || !z.uuid().safeParse(companyId).success) return null
  const { data, error } = await client.supabase
    .from("company_memberships")
    .select("company_id")
    .eq("company_id", companyId)
    .eq("user_id", client.user.id)
    .maybeSingle()
  return !error && data ? companyId : null
}

/** What OpenBids already knows, to fill in the request form. Never throws. */
export async function getServiceRequestPrefill(companyId: string | null): Promise<ServiceRequestPrefill | null> {
  try {
    const client = await verifiedCustomer()
    if (!client) return null
    const company = await memberCompany(client, companyId)
    const [profile, quoteProfile, workspace] = await Promise.all([
      client.supabase.from("profiles").select("display_name").eq("user_id", client.user.id).maybeSingle(),
      company
        ? client.supabase.from("workspace_quote_profiles").select("business_name,phone").eq("company_id", company).maybeSingle()
        : null,
      company ? client.supabase.from("companies").select("name").eq("id", company).maybeSingle() : null,
    ])
    const businessName = (quoteProfile?.data?.business_name as string | undefined)?.trim()
    return {
      name: ((profile.data?.display_name as string | null | undefined) ?? "").trim(),
      company: businessName || ((workspace?.data?.name as string | null | undefined) ?? "").trim(),
      phone: ((quoteProfile?.data?.phone as string | undefined) ?? "").trim(),
    }
  } catch {
    return null
  }
}

/** Saves a request for a service and tells the team and the customer straight away. */
export async function submitServiceRequest(input: ServiceRequestInput): Promise<ServiceRequestResult> {
  // Honeypot: the same reply as a real request, but nothing is saved or sent.
  if (typeof input?.website === "string" && input.website.trim()) return { ok: true }
  const parsed = parseServiceRequest(input)
  if (!parsed.ok) return { ok: false, code: "invalid", message: parsed.message, fields: parsed.fields }
  try {
    const client = await verifiedCustomer()
    if (!client) return signedOut

    // Fast, friendly check. The database enforces the same limit atomically
    // (20261211190000_service_request_rate_limit.sql).
    const since = new Date(Date.now() - 60 * 60 * 1000).toISOString()
    const recent = await client.supabase
      .from("service_requests")
      .select("id", { count: "exact", head: true })
      .eq("user_id", client.user.id)
      .gte("created_at", since)
    if (recent.error) return unavailable
    if ((recent.count ?? 0) >= SERVICE_REQUEST_HOURLY_LIMIT) return rateLimited

    const companyId = await memberCompany(client, input.companyId)
    const { data, error } = await client.supabase
      .from("service_requests")
      .insert({
        user_id: client.user.id,
        company_id: companyId,
        service_slug: parsed.service.slug,
        contact_name: parsed.data.name,
        phone: parsed.data.phone,
        company_name: parsed.data.company,
        note: parsed.data.note,
        price_label: parsed.priceLabel,
      })
      .select("id,created_at")
      .single()
    if (error?.message?.includes("service_request_rate_limited")) return rateLimited
    if (error || !data) {
      console.error("service_request_insert_failed", { code: error?.code ?? "no_row" })
      return unavailable
    }

    await notify({
      id: data.id as string,
      serviceName: parsed.service.name,
      priceLabel: parsed.priceLabel,
      contactName: parsed.data.name,
      phone: parsed.data.phone,
      companyName: parsed.data.company,
      note: parsed.data.note,
      customerEmail: client.user.email as string,
      createdAt: new Date(data.created_at as string),
      adminUrl: absoluteUrl(`/admin/requests?request=${data.id}`),
      serviceUrl: absoluteUrl(servicePath(parsed.service.slug)),
    }).catch(() => console.error("service_request_email_failed"))
    return { ok: true }
  } catch {
    return unavailable
  }
}

/**
 * The request is already saved, so a failed email never fails the request: the
 * team still sees it in admin. Failures are logged with an outcome code only.
 */
async function notify(request: ServiceRequestEmailInput) {
  const from = servicesFrom()
  const inbox = servicesInbox()
  const team = teamRequestEmail(request)
  const customer = customerRequestEmail(request)
  const [teamOutcome, customerOutcome] = await Promise.all([
    inbox.length
      ? sendResendEmail({ from, to: inbox, replyTo: request.customerEmail, idempotencyKey: `service-request/${request.id}/team`, ...team })
      : Promise.resolve({ status: "failed" as const, code: "configuration" as const }),
    sendResendEmail({ from, to: [request.customerEmail], replyTo: inbox[0], idempotencyKey: `service-request/${request.id}/customer`, ...customer }),
  ])
  if (teamOutcome.status !== "sent")
    console.error("service_request_team_email_failed", { status: teamOutcome.status, code: teamOutcome.code })
  if (customerOutcome.status !== "sent")
    console.warn("service_request_customer_email_failed", { status: customerOutcome.status, code: customerOutcome.code })
}

export type MyServiceRequest = { id: string; slug: string; createdAt: string; status: string }

/** The signed-in customer's own requests, newest first (RLS keeps it to their rows). Never throws. */
export async function listMyServiceRequests(): Promise<MyServiceRequest[]> {
  try {
    const client = await verifiedCustomer()
    if (!client) return []
    const { data, error } = await client.supabase
      .from("service_requests")
      .select("id,service_slug,created_at,status")
      .eq("user_id", client.user.id)
      .order("created_at", { ascending: false })
      .limit(20)
    if (error || !data) return []
    return data.map((row) => ({
      id: row.id as string,
      slug: row.service_slug as string,
      createdAt: row.created_at as string,
      status: row.status as string,
    }))
  } catch {
    return []
  }
}
