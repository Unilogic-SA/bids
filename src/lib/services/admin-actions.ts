"use server"

import { after } from "next/server"
import { z } from "zod"

import { adminAction } from "@/lib/admin/guard"
import { sendResendEmail } from "@/lib/email/resend"
import { absoluteUrl } from "@/lib/seo"
import { serviceName, serviceSpacePath } from "./catalogue"
import { requestCompleteEmail, servicesFrom } from "./emails"
import { SERVICE_FILES_BUCKET } from "./files"
import { createUpload, customerEmail, emailOtherSide, messageFiles, messageInput, uploadInput, type UploadTicket } from "./space"
import { SERVICE_STATUSES } from "./status"
import type { ServiceMessage } from "./thread"

type Failed = { ok: false; message: string }
type Saved = { ok: true } | Failed
type SentMessage = { ok: true; message: ServiceMessage } | Failed
type EditedMessage = { ok: true; body: string } | Failed

const request = z.object({ requestId: z.uuid() })
const teamMessage = messageInput.extend({ requestId: z.uuid() })
const teamUpload = uploadInput.extend({ requestId: z.uuid() })
const quoteInput = z.object({
  requestId: z.uuid(),
  clientId: z.uuid(),
  amountCents: z.number().int().min(100, "Enter an amount of at least R1.").max(1_000_000_000, "That amount is too large."),
  summary: z.string().trim().min(1, "Say what the price covers.").max(2000, "Keep this under 2,000 characters."),
})
const statusInput = z.object({ requestId: z.uuid(), status: z.enum(SERVICE_STATUSES) })
const messageRef = z.object({ requestId: z.uuid(), messageId: z.uuid() })
const messageEdit = messageRef.extend({ body: z.string().max(4000, "Keep messages under 4,000 characters.") })
const noteInput = z.object({ requestId: z.uuid(), note: z.string().max(4000, "Keep the note under 4,000 characters.") })

const target = (id: string) => ({ targetType: "service_request", targetId: id })
const SEND_FAILED = "Your message could not be sent. Please try again."
const SAVE_FAILED = "The change could not be saved. Please try again."

function failed(requestId: string, error: { code: string; message: string }, message: string) {
  const closed = error.message.includes("service_request_unavailable")
  if (!closed) console.error("service_team_write_failed", { code: error.code })
  return {
    result: { ok: false as const, message: closed ? "Messages are closed for this request." : message },
    audit: { ...target(requestId), outcome: "failed" as const },
  }
}

/** A message to the customer, who gets an email if they aren't reading. */
export const sendTeamMessage = adminAction<typeof teamMessage, SentMessage>("service_request.message", teamMessage, async (input, { service, session }) => {
  const { data, error } = await service.rpc("admin_send_service_message", {
    p_actor_id: session.user.id,
    p_request_id: input.requestId,
    p_client_id: input.clientId,
    p_body: input.body,
    p_files: messageFiles(input.files),
  })
  if (error) return failed(input.requestId, error, SEND_FAILED)
  const message = data as ServiceMessage
  emailOtherSide("customer", input.requestId, message)
  // What was written stays in the conversation, not in the log.
  return { result: { ok: true as const, message }, audit: { ...target(input.requestId), summary: { messageId: message.id, files: message.files.length } } }
})

/** A price the customer can accept or decline. It replaces one still waiting for an answer. */
export const sendServiceQuote = adminAction<typeof quoteInput, SentMessage>("service_request.quote", quoteInput, async (input, { service, session }) => {
  const { data, error } = await service.rpc("admin_send_service_quote", {
    p_actor_id: session.user.id,
    p_request_id: input.requestId,
    p_client_id: input.clientId,
    p_amount_cents: input.amountCents,
    p_summary: input.summary,
  })
  if (error) return failed(input.requestId, error, "The quote could not be sent. Please try again.")
  const message = data as ServiceMessage
  emailOtherSide("customer", input.requestId, message)
  return { result: { ok: true as const, message }, audit: { ...target(input.requestId), summary: { quoteId: message.quoteId, amountCents: input.amountCents } } }
})

export const createTeamUpload = adminAction<typeof teamUpload, UploadTicket>("service_request.upload", teamUpload, async (input, { service }) => {
  const { data } = await service.from("service_requests").select("id").eq("id", input.requestId).maybeSingle()
  if (!data) return { result: { ok: false as const, message: "That request could not be found." }, audit: null }
  // The message that carries the file is what gets logged.
  return { result: await createUpload(service, input.requestId, input), audit: null }
})

export const setServiceStatus = adminAction<typeof statusInput, Saved>("service_request.status", statusInput, async ({ requestId, status }, { service }) => {
  const { data: before } = await service.from("service_requests").select("status,user_id,service_slug,contact_name").eq("id", requestId).maybeSingle()
  if (!before) return { result: { ok: false as const, message: "That request could not be found." }, audit: null }
  if (before.status === status) return { result: { ok: true as const }, audit: null }
  const { error } = await service.from("service_requests").update({ status }).eq("id", requestId)
  if (error) return failed(requestId, error, SAVE_FAILED)
  // The one status that emails on its own; the others come with a message or a quote.
  if (status === "done") after(() => emailDone(requestId, before as Parameters<typeof emailDone>[1]))

  async function emailDone(id: string, row: { user_id: string; service_slug: string; contact_name: string }) {
    const to = await customerEmail(service, row.user_id).catch(() => "")
    const outcome = await sendResendEmail({
      from: servicesFrom(),
      to: to ? [to] : [],
      idempotencyKey: `service-request/${id}/complete`,
      ...requestCompleteEmail({ serviceName: serviceName(row.service_slug), contactName: row.contact_name, url: absoluteUrl(serviceSpacePath(id)) }),
    })
    if (outcome.status !== "sent") console.warn("service_request_complete_email_failed", { status: outcome.status, code: outcome.code })
  }
  return { result: { ok: true as const }, audit: { ...target(requestId), summary: { status: { before: before.status, after: status } } } }
})

/** The team's private note. Never shown to the customer. */
export const saveServiceNote = adminAction<typeof noteInput, Saved>("service_request.note", noteInput, async ({ requestId, note }, { service }) => {
  const { data, error } = await service.from("service_requests").update({ admin_note: note }).eq("id", requestId).select("id")
  if (error) return failed(requestId, error, SAVE_FAILED)
  if (!data.length) return { result: { ok: false as const, message: "That request could not be found." }, audit: null }
  return { result: { ok: true as const }, audit: target(requestId) }
})

/** Takes a request off "Needs reply" without writing, such as after a thank-you. */
export const markNoReplyNeeded = adminAction<typeof request, Saved>("service_request.no_reply", request, async ({ requestId }, { service }) => {
  const now = new Date().toISOString()
  const { error } = await service.from("service_requests").update({ team_handled_at: now, team_read_at: now }).eq("id", requestId)
  if (error) return failed(requestId, error, SAVE_FAILED)
  return { result: { ok: true as const }, audit: target(requestId) }
})

/** The team has seen everything so far. Opening the request is already in the log. */
export const markTeamRead = adminAction<typeof request, Saved>("service_request.read", request, async ({ requestId }, { service }) => {
  const { error } = await service.from("service_requests").update({ team_read_at: new Date().toISOString() }).eq("id", requestId)
  return { result: error ? { ok: false as const, message: SAVE_FAILED } : { ok: true as const }, audit: null }
})

/** A message hasn't been seen for a while: email the customer, if they haven't had one for it. */
export const nudgeCustomer = adminAction<typeof request, Saved>("service_request.nudge", request, async ({ requestId }) => {
  emailOtherSide("customer", requestId)
  return { result: { ok: true as const }, audit: null }
})

const NOT_FOUND = { result: { ok: false as const, message: "That message could not be found. It may have been deleted." }, audit: null }

/** Changes the words of a message the team sent. Customers can't edit or delete messages. */
export const editServiceMessage = adminAction<typeof messageEdit, EditedMessage>("service_request.message_edit", messageEdit, async (input, { service }) => {
  const body = input.body.trim()
  const { data: message } = await service
    .from("service_messages")
    .select("id, sender, kind, service_message_files(id)")
    .eq("id", input.messageId)
    .eq("request_id", input.requestId)
    .maybeSingle()
  if (!message || message.kind !== "text") return NOT_FOUND
  if (message.sender !== "team") return { result: { ok: false as const, message: "Only the team's own messages can be edited." }, audit: null }
  if (!body && !message.service_message_files.length) return { result: { ok: false as const, message: "Write something, or delete the message instead." }, audit: null }
  const { error } = await service.from("service_messages").update({ body }).eq("id", input.messageId)
  if (error) return failed(input.requestId, error, SAVE_FAILED)
  // What was written stays in the conversation, not in the log.
  return { result: { ok: true as const, body }, audit: { ...target(input.requestId), summary: { messageId: input.messageId } } }
})

/** Takes a written message, and any files on it, out of the conversation for both sides. */
export const deleteServiceMessage = adminAction<typeof messageRef, Saved>("service_request.message_delete", messageRef, async (input, { service }) => {
  const { data: message } = await service
    .from("service_messages")
    .select("id, sender, kind, service_message_files(path)")
    .eq("id", input.messageId)
    .eq("request_id", input.requestId)
    .maybeSingle()
  if (!message || message.kind !== "text") return NOT_FOUND
  const { error } = await service.from("service_messages").delete().eq("id", input.messageId)
  if (error) return failed(input.requestId, error, SAVE_FAILED)
  const paths = message.service_message_files.map((file) => file.path)
  if (paths.length) {
    const { error: removed } = await service.storage.from(SERVICE_FILES_BUCKET).remove(paths)
    // The message is gone either way; a stored file left behind is only space.
    if (removed) console.warn("service_message_files_remove_failed", { count: paths.length })
  }
  return {
    result: { ok: true as const },
    audit: { ...target(input.requestId), summary: { messageId: input.messageId, sender: message.sender, files: paths.length } },
  }
})
