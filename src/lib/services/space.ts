import "server-only"

import { after } from "next/server"
import { z } from "zod"

import { sendResendEmail } from "@/lib/email/resend"
import { avatarUrl } from "@/lib/profile/avatar"
import { absoluteUrl } from "@/lib/seo"
import { createServiceRoleClient, hasSupabaseServiceRoleConfig, type createServerAuthClient } from "@/lib/supabase/server"
import { serviceName, serviceSpacePath } from "./catalogue"
import { customerMessageEmail, customerQuoteEmail, servicesFrom, servicesInbox, teamMessageEmail } from "./emails"
import { fileProblem, fileType, MAX_FILES_PER_MESSAGE, newFilePath, SERVICE_FILES_BUCKET } from "./files"
import type { ServiceSide } from "./status"
import type { ServiceMessage, ServiceThread } from "./thread"

/** The customer's own client (RLS applies) or the service role behind an admin check. */
type Client = Awaited<ReturnType<typeof createServerAuthClient>> | ReturnType<typeof createServiceRoleClient>

type Person = { name: string | null; avatarPath: string | null } | null
type RawThread = Omit<ServiceThread, "request"> & { request: Omit<ServiceThread["request"], "person"> & { person: Person } }

export const moment = z.iso.datetime({ offset: true })

/** The shared space: the request with its conversation. Null when it isn't theirs to see. */
export async function readThread(client: Client, requestId: string, range: { after?: string | null; before?: string | null } = {}): Promise<ServiceThread | null> {
  const { data, error } = await client.rpc("service_thread", {
    p_request_id: requestId,
    p_after: range.after ?? null,
    p_before: range.before ?? null,
  })
  if (error) throw new Error(`service_thread ${error.code}`)
  if (!data) return null
  const thread = data as RawThread
  const person = thread.request.person
  return {
    ...thread,
    request: { ...thread.request, person: person ? { name: person.name, avatarUrl: avatarUrl(person.avatarPath) } : null },
  }
}

const storedFile = z.object({
  path: z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.[a-z0-9]{2,5}$/),
  name: z.string().trim().min(1).max(200),
})
/** A message as it arrives from either side. */
export const messageInput = z.object({
  clientId: z.uuid(),
  body: z.string().max(4000, "Keep messages under 4,000 characters.").default(""),
  files: z.array(storedFile).max(MAX_FILES_PER_MESSAGE).default([]),
})
export type MessageInput = z.input<typeof messageInput>

/** The files as the database stores them; the type follows the stored path, never the browser's word. */
export const messageFiles = (files: z.infer<typeof messageInput>["files"]) =>
  files.map((file) => ({ ...file, mime: fileType(file.path) ?? "application/octet-stream" }))

export const uploadInput = z.object({ name: z.string().trim().min(1).max(200), size: z.number().int().min(0) })
export type UploadTicket = { ok: true; path: string; url: string; type: string } | { ok: false; message: string }

const UPLOAD_FAILED = "The file could not be uploaded. Please try again."

/**
 * A one-time address the browser uploads straight to, so files never pass
 * through the Worker. Storage checks the person, the type and the size again.
 */
export async function createUpload(client: Client, requestId: string, file: z.infer<typeof uploadInput>): Promise<UploadTicket> {
  const problem = fileProblem(file)
  if (problem) return { ok: false, message: problem }
  const path = newFilePath(requestId, file.name)
  const { data, error } = await client.storage.from(SERVICE_FILES_BUCKET).createSignedUploadUrl(path)
  if (error || !data) {
    console.error("service_upload_url_failed", { message: error?.name ?? "no_data" })
    return { ok: false, message: UPLOAD_FAILED }
  }
  return { ok: true, path, url: data.signedUrl, type: fileType(file.name)! }
}

/** A link to one file that works for a minute. Opening saves it, unless it's shown in the page. */
export async function fileLink(client: Client, requestId: string, fileId: string, inline: boolean): Promise<string | null> {
  const { data } = await client.from("service_message_files").select("path,name").eq("id", fileId).eq("request_id", requestId).maybeSingle()
  if (!data) return null
  const signed = await client.storage
    .from(SERVICE_FILES_BUCKET)
    .createSignedUrl(data.path as string, 60, inline ? undefined : { download: data.name as string })
  return signed.data?.signedUrl ?? null
}

/** The customer's sign-in email, read with the service role. */
export async function customerEmail(service: ReturnType<typeof createServiceRoleClient>, userId: string) {
  const { data } = await service.auth.admin.getUserById(userId)
  return data.user?.email ?? ""
}

/** Where team emails go: SERVICES_INBOX, or the person the request is assigned to. */
export async function teamRecipients(service: ReturnType<typeof createServiceRoleClient>, assignedTo: string | null) {
  const inbox = servicesInbox()
  if (inbox.length || !assignedTo) return inbox
  const email = await customerEmail(service, assignedTo).catch(() => "")
  return email ? [email] : []
}

/**
 * Tells the other side there is something new, by email, after the reply to the
 * browser. At most one per unread stretch, and none while they are reading
 * (public.claim_service_email). A quote always goes out. Never throws.
 */
export function emailOtherSide(to: ServiceSide, requestId: string, message?: Pick<ServiceMessage, "id" | "kind">) {
  after(() => notify(to, requestId, message).catch(() => console.error("service_message_email_failed", { to, code: "error" })))
}

async function notify(to: ServiceSide, requestId: string, message?: Pick<ServiceMessage, "id" | "kind">) {
  if (!hasSupabaseServiceRoleConfig()) return
  const service = createServiceRoleClient()
  const quote = to === "customer" && message?.kind === "quote"
  const { data: claimed, error } = await service.rpc("claim_service_email", { p_request_id: requestId, p_to: to })
  if (error) throw new Error(error.code)
  if (!claimed && !quote) return
  const { data: request } = await service
    .from("service_requests")
    .select("user_id,service_slug,contact_name,company_name,assigned_to")
    .eq("id", requestId)
    .maybeSingle()
  if (!request) return
  const about = { serviceName: serviceName(request.service_slug as string), contactName: request.contact_name as string }
  const recipients =
    to === "customer"
      ? [await customerEmail(service, request.user_id as string)].filter(Boolean)
      : await teamRecipients(service, request.assigned_to as string | null)
  const email =
    to === "team"
      ? teamMessageEmail({ ...about, companyName: request.company_name as string, url: absoluteUrl(`/admin/requests/${requestId}`) })
      : (quote ? customerQuoteEmail : customerMessageEmail)({ ...about, url: absoluteUrl(serviceSpacePath(requestId)) })
  const outcome = await sendResendEmail({
    from: servicesFrom(),
    to: recipients,
    // One per unread stretch: the claim above already guarantees it, the key covers retries.
    idempotencyKey: `service-message/${message?.id ?? `${requestId}/${Math.floor(Date.now() / 60_000)}`}/${to}`,
    ...email,
  })
  if (outcome.status !== "sent") console.warn("service_message_email_failed", { to, status: outcome.status, code: outcome.code })
}
