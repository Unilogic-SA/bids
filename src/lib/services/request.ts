import { z } from "zod"

import { findService, servicePriceLabel, type Service } from "./catalogue"

/** At most this many requests per person per hour (checked in the server action). */
export const SERVICE_REQUEST_HOURLY_LIMIT = 5

/**
 * A South African number, as people type it: 082 123 4567, +27 82 123 4567,
 * 27821234567 or (021) 123-4567. Format check only: we call it, we don't verify it.
 */
export function normalizeSaPhone(value: string) {
  const compact = value.replace(/[\s().-]/g, "")
  const digits = compact.startsWith("+") ? compact.slice(1) : compact
  if (!/^\d+$/.test(digits)) return null
  if (/^0[1-9]\d{8}$/.test(digits)) return digits
  if (/^27[1-9]\d{8}$/.test(digits)) return `0${digits.slice(2)}`
  return null
}

/** 0821234567 → 082 123 4567, for people to read. */
export function formatSaPhone(local: string) {
  return /^0\d{9}$/.test(local) ? `${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}` : local
}

/** wa.me wants the international number without + or leading zero. */
export function whatsappNumber(local: string) {
  return /^0\d{9}$/.test(local) ? `27${local.slice(1)}` : null
}

const text = (max: number, label: string) =>
  z.string().trim().max(max, `${label} must be ${max} characters or fewer.`)

export const serviceRequestSchema = z.object({
  slug: z.string().refine((slug) => Boolean(findService(slug)), "Choose a service."),
  name: text(200, "Your name").min(1, "Enter your name."),
  phone: z
    .string()
    .trim()
    .max(50, "Enter a South African phone number, like 082 123 4567.")
    .transform((value, context) => {
      const phone = normalizeSaPhone(value)
      if (!phone) {
        context.addIssue({ code: "custom", message: "Enter a South African phone number, like 082 123 4567." })
        return z.NEVER
      }
      return phone
    }),
  company: text(200, "Company name").default(""),
  note: text(2000, "Your note").default(""),
})

export type ServiceRequestInput = {
  slug: string
  name: string
  phone: string
  company?: string
  note?: string
  /** Honeypot: people never see or fill it. */
  website?: string
  /** The workspace the request was made from, if any. */
  companyId?: string | null
}

export type ServiceRequestField = "name" | "phone" | "company" | "note"

export type ServiceRequestResult =
  | { ok: true }
  | {
      ok: false
      code: "invalid" | "unauthorized" | "rate_limited" | "unavailable"
      message: string
      fields?: Partial<Record<ServiceRequestField, string>>
    }

export type ServiceRequestPrefill = { name: string; company: string; phone: string }

export function parseServiceRequest(input: ServiceRequestInput) {
  const parsed = serviceRequestSchema.safeParse(input)
  if (parsed.success) {
    const service = findService(parsed.data.slug) as Service
    return { ok: true as const, data: parsed.data, service, priceLabel: servicePriceLabel(service.price) }
  }
  const fields: Partial<Record<ServiceRequestField, string>> = {}
  for (const issue of parsed.error.issues) {
    const field = issue.path[0]
    if ((field === "name" || field === "phone" || field === "company" || field === "note") && !fields[field])
      fields[field] = issue.message
  }
  return {
    ok: false as const,
    message: Object.values(fields)[0] ?? parsed.error.issues[0]?.message ?? "Check the form and try again.",
    fields,
  }
}
