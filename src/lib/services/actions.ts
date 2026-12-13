"use server"

import { after } from "next/server"
import { z } from "zod"

import { isVerifiedCustomer } from "@/lib/auth/workspace"
import { sendResendEmail } from "@/lib/email/resend"
import { absoluteUrl } from "@/lib/seo"
import { createServerAuthClient, createServiceRoleClient, hasSupabasePublicConfig, hasSupabaseServiceRoleConfig } from "@/lib/supabase/server"
import { serviceSpacePath } from "./catalogue"
import { customerRequestEmail, servicesFrom, servicesInbox, teamRequestEmail, type ServiceRequestEmailInput } from "./emails"
import { describeAnswers } from "./questions"
import {
  parseServiceRequest,
  SERVICE_REQUEST_HOURLY_LIMIT,
  type ServiceRequestInput,
  type ServiceRequestPrefill,
  type ServiceRequestResult,
} from "./request"
import { teamRecipients } from "./space"

const unavailable: ServiceRequestResult = {
  ok: false,
  code: "unavailable",
  message: "Your request could not be sent. Please try again.",
}
const rateLimited: ServiceRequestResult = {
  ok: false,
  code: "rate_limited",
  message: "You've sent several requests in the last hour. We'll reply to those first; try again later.",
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
      company ? client.supabase.from("workspace_quote_profiles").select("business_name").eq("company_id", company).maybeSingle() : null,
      company ? client.supabase.from("companies").select("name").eq("id", company).maybeSingle() : null,
    ])
    const businessName = (quoteProfile?.data?.business_name as string | undefined)?.trim()
    return {
      name: ((profile.data?.display_name as string | null | undefined) ?? "").trim(),
      company: businessName || ((workspace?.data?.name as string | null | undefined) ?? "").trim(),
    }
  } catch {
    return null
  }
}

/** Saves a request, which opens its space, and tells the team and the customer by email. */
export async function submitServiceRequest(input: ServiceRequestInput): Promise<ServiceRequestResult> {
  // Honeypot: the same reply as a real request, but nothing is saved or sent.
  if (typeof input?.website === "string" && input.website.trim()) return { ok: true, id: "" }
  const parsed = parseServiceRequest(input)
  if (!parsed.ok) return { ok: false, code: "invalid", message: parsed.message, fields: parsed.fields }
  const request = parsed.data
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
        service_slug: request.service.slug,
        contact_name: request.name,
        company_name: request.company,
        note: request.note,
        details: request.details,
        tender_ocid: request.tenderOcid,
      })
      .select("id,created_at,assigned_to,tenders(title,bid_description,tender_no)")
      .single()
    if (error?.message?.includes("service_request_rate_limited")) return rateLimited
    if (error?.code === "23503")
      return { ok: false, code: "invalid", message: "Choose the tender again.", fields: { tenderOcid: "That tender isn't available any more. Choose another, or describe it." } }
    if (error || !data) {
      console.error("service_request_insert_failed", { code: error?.code ?? "no_row" })
      return unavailable
    }

    const id = data.id as string
    const tender = data.tenders as unknown as { title: string | null; bid_description: string | null; tender_no: string | null } | null
    const answers: [string, string][] = [
      ...(tender ? [["Tender", [tender.tender_no, tender.bid_description || tender.title].filter(Boolean).join(": ")] as [string, string]] : []),
      ...describeAnswers(request.service.slug, request.details).map((row): [string, string] => [row.label, row.values.join("\n")]),
    ]
    const email: ServiceRequestEmailInput = {
      serviceName: request.service.name,
      contactName: request.name,
      companyName: request.company,
      customerEmail: client.user.email as string,
      answers,
      note: request.note,
      createdAt: new Date(data.created_at as string),
      adminUrl: absoluteUrl(`/admin/requests/${id}`),
      spaceUrl: absoluteUrl(serviceSpacePath(id)),
    }
    after(() => notify(id, data.assigned_to as string | null, email).catch(() => console.error("service_request_email_failed")))
    return { ok: true, id }
  } catch {
    return unavailable
  }
}

/**
 * The request is already saved, so a failed email never fails the request: the
 * team still sees it in admin. Failures are logged with an outcome code only.
 */
async function notify(id: string, assignedTo: string | null, request: ServiceRequestEmailInput) {
  const from = servicesFrom()
  const service = hasSupabaseServiceRoleConfig() ? createServiceRoleClient() : null
  const inbox = service ? await teamRecipients(service, assignedTo) : servicesInbox()
  const [teamOutcome, customerOutcome] = await Promise.all([
    sendResendEmail({ from, to: inbox, idempotencyKey: `service-request/${id}/team`, ...teamRequestEmail(request) }),
    sendResendEmail({ from, to: [request.customerEmail], idempotencyKey: `service-request/${id}/customer`, ...customerRequestEmail(request) }),
    // Counts as the team's email for this stretch, so a quick follow-up message doesn't send a second one.
    service?.rpc("claim_service_email", { p_request_id: id, p_to: "team" }),
  ])
  if (teamOutcome.status !== "sent")
    console.error("service_request_team_email_failed", { status: teamOutcome.status, code: teamOutcome.code })
  if (customerOutcome.status !== "sent")
    console.warn("service_request_customer_email_failed", { status: customerOutcome.status, code: customerOutcome.code })
}
