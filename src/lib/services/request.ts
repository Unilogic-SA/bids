import { z } from "zod"

import { findService, type Service } from "./catalogue"
import { complianceAnswers, draftingAnswers } from "./questions"

/** At most this many requests per person per hour (checked in the server action). */
export const SERVICE_REQUEST_HOURLY_LIMIT = 5

/** 0821234567 → 082 123 4567, for people to read. Older requests carry a phone number. */
export function formatSaPhone(local: string) {
  return /^0\d{9}$/.test(local) ? `${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}` : local
}

const text = (max: number, label: string) =>
  z.string().trim().max(max, `${label} must be ${max.toLocaleString("en")} characters or fewer.`)

const about = z.object({
  name: text(200, "Your name").min(1, "Enter your name."),
  company: text(200, "Business name").default(""),
  note: text(2000, "Your note").default(""),
})

/** Everything the form holds. Each service uses its own part. */
export type ServiceRequestValues = {
  name: string
  company: string
  note: string
  /** Tender drafting: a tender OpenBids lists, or one described in the customer's words. */
  tenderOcid: string
  tender: string
  closing: string
  help: string[]
  /** Compliance house. */
  stage: string
  checks: string[]
  deadline: string
}
export type ServiceRequestField = keyof ServiceRequestValues

export const emptyRequestValues = (): ServiceRequestValues => ({
  name: "",
  company: "",
  note: "",
  tenderOcid: "",
  tender: "",
  closing: "",
  help: [],
  stage: "",
  checks: [],
  deadline: "",
})

export type ServiceRequestInput = Partial<ServiceRequestValues> & {
  slug: string
  /** Honeypot: people never see or fill it. */
  website?: string
  /** The workspace the request was made from, if any. */
  companyId?: string | null
}

export type ServiceRequestResult =
  | { ok: true; id: string }
  | {
      ok: false
      code: "invalid" | "unauthorized" | "rate_limited" | "unavailable"
      message: string
      fields?: Partial<Record<ServiceRequestField, string>>
    }

export type ServiceRequestPrefill = { name: string; company: string }

export type ParsedServiceRequest = z.infer<typeof about> & {
  service: Service
  tenderOcid: string | null
  details: Record<string, unknown>
}

const OCID = /^[A-Za-z0-9_-]{1,200}$/

/** Leaves unanswered questions out, so they don't read back as blanks. */
const answered = (details: Record<string, unknown>) => Object.fromEntries(Object.entries(details).filter(([, value]) => value !== ""))

export function parseServiceRequest(
  input: ServiceRequestInput
): { ok: true; data: ParsedServiceRequest } | { ok: false; message: string; fields: Partial<Record<ServiceRequestField, string>> } {
  const service = findService(input?.slug)
  if (!service) return { ok: false, message: "Choose a service.", fields: {} }
  const drafting = service.slug === "tender-drafting"
  const tenderOcid = drafting && typeof input.tenderOcid === "string" && OCID.test(input.tenderOcid) ? input.tenderOcid : null

  const person = about.safeParse(input)
  const answers = drafting
    ? draftingAnswers.safeParse(tenderOcid ? { ...input, tender: "", closing: "" } : input)
    : complianceAnswers.safeParse(input)

  const fields: Partial<Record<ServiceRequestField, string>> = {}
  for (const issue of [...(person.error?.issues ?? []), ...(answers.error?.issues ?? [])]) {
    const field = issue.path[0] as ServiceRequestField
    fields[field] ??= issue.message
  }
  if (drafting && !tenderOcid && !fields.tender && !String(input.tender ?? "").trim())
    fields.tender = "Tell us which tender this is for."
  if (!person.success || !answers.success || Object.keys(fields).length)
    return { ok: false, message: Object.values(fields)[0] ?? "Check the form and try again.", fields }

  return { ok: true, data: { ...person.data, service, tenderOcid, details: answered(answers.data) } }
}
