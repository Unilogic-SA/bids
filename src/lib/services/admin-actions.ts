"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import { adminAction } from "@/lib/admin/guard"
import { sendResendEmail } from "@/lib/email/resend"
import { absoluteUrl } from "@/lib/seo"
import { customerEmail, isServiceRequestStatus } from "./admin"
import { findService, servicePath } from "./catalogue"
import { requestCompleteEmail, servicesFrom, servicesInbox } from "./emails"

export type UpdateServiceRequestResult = { ok: true; emailed: boolean; emailFailed: boolean } | { ok: false; message: string }

const input = z.object({
  id: z.uuid(),
  status: z.string().refine(isServiceRequestStatus),
  adminNote: z.string().max(4000, "Keep the note under 4,000 characters."),
})

const SAVE_FAILED = "The change could not be saved. Please try again."

/** Team only: change a request's status or note. Moving it to Done emails the customer once. */
export const updateServiceRequest = adminAction<typeof input, UpdateServiceRequestResult>("service_request.update", input, async ({ id, status, adminNote }, { service }) => {
  const { data: before, error: readError } = await service
    .from("service_requests")
    .select("status,user_id,service_slug,contact_name,admin_note")
    .eq("id", id)
    .maybeSingle()
  if (readError || !before) return { result: { ok: false as const, message: "That request could not be found." }, audit: null }

  const { error } = await service.from("service_requests").update({ status, admin_note: adminNote }).eq("id", id)
  const changes = {
    status: { before: before.status, after: status },
    noteChanged: (before.admin_note ?? "") !== adminNote,
  }
  if (error) {
    console.error("service_request_update_failed", { code: error.code })
    return {
      result: { ok: false as const, message: SAVE_FAILED },
      audit: { targetType: "service_request", targetId: id, outcome: "failed" as const, summary: changes },
    }
  }
  revalidatePath("/admin/requests")

  // The only status email: Done, and only on the change into Done.
  if (status !== "done" || before.status === "done") {
    return {
      result: { ok: true as const, emailed: false, emailFailed: false },
      audit: { targetType: "service_request", targetId: id, summary: { ...changes, doneEmail: "not_needed" } },
    }
  }

  const to = await customerEmail(service, before.user_id as string).catch(() => "")
  const catalogue = findService(before.service_slug as string)
  const email = requestCompleteEmail({
    serviceName: catalogue?.name ?? "service",
    contactName: before.contact_name as string,
    serviceUrl: absoluteUrl(catalogue ? servicePath(catalogue.slug) : "/services"),
  })
  const outcome = to
    ? await sendResendEmail({
        from: servicesFrom(),
        to: [to],
        replyTo: servicesInbox()[0],
        idempotencyKey: `service-request/${id}/complete`,
        ...email,
      })
    : { status: "failed" as const, code: "configuration" as const }
  const sent = outcome.status === "sent"
  if (!sent) console.warn("service_request_complete_email_failed", { status: outcome.status, code: outcome.code })
  return {
    result: { ok: true as const, emailed: sent, emailFailed: !sent },
    audit: { targetType: "service_request", targetId: id, summary: { ...changes, doneEmail: sent ? "sent" : "failed" } },
  }
})
