"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import { getAdminSession } from "@/lib/admin/auth"
import { sendResendEmail } from "@/lib/email/resend"
import { absoluteUrl } from "@/lib/seo"
import { createServiceRoleClient } from "@/lib/supabase/server"
import { customerEmail, isServiceRequestStatus } from "./admin"
import { findService, servicePath } from "./catalogue"
import { requestCompleteEmail, servicesFrom, servicesInbox } from "./emails"

export type UpdateServiceRequestResult = { ok: true; emailed: boolean; emailFailed: boolean } | { ok: false; message: string }

const input = z.object({
  id: z.uuid(),
  status: z.string().refine(isServiceRequestStatus),
  adminNote: z.string().max(4000, "Keep the note under 4,000 characters."),
})

/** Team only: change a request's status or note. Moving it to Done emails the customer once. */
export async function updateServiceRequest(values: { id: string; status: string; adminNote: string }): Promise<UpdateServiceRequestResult> {
  const session = await getAdminSession()
  if (!session) return { ok: false, message: "Your admin session has ended. Sign in again." }
  const parsed = input.safeParse(values)
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message || "Check the status and note." }
  const { id, status, adminNote } = parsed.data
  try {
    const service = createServiceRoleClient()
    const { data: before, error: readError } = await service
      .from("service_requests")
      .select("status,user_id,service_slug,contact_name")
      .eq("id", id)
      .maybeSingle()
    if (readError || !before) return { ok: false, message: "That request could not be found." }
    const { error } = await service.from("service_requests").update({ status, admin_note: adminNote }).eq("id", id)
    if (error) {
      console.error("service_request_update_failed", { code: error.code })
      return { ok: false, message: "The change could not be saved. Please try again." }
    }
    revalidatePath("/admin/requests")

    // The only status email: Done, and only on the change into Done.
    if (status !== "done" || before.status === "done") return { ok: true, emailed: false, emailFailed: false }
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
    if (outcome.status !== "sent") {
      console.warn("service_request_complete_email_failed", { status: outcome.status, code: outcome.code })
      return { ok: true, emailed: false, emailFailed: true }
    }
    return { ok: true, emailed: true, emailFailed: false }
  } catch {
    return { ok: false, message: "The change could not be saved. Please try again." }
  }
}
