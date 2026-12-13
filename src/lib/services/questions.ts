import { z } from "zod"

/**
 * What each service asks, and how the answers read back. The same labels show
 * on the form, in the customer's space and in admin. Answers are stored as
 * `service_requests.details` with these keys.
 */
type Option = { value: string; label: string }

/** `all` covers every other choice, so picking it clears them. */
export const ALL = "all"

export const DRAFT_HELP: Option[] = [
  { value: ALL, label: "The whole response" },
  { value: "proposal", label: "The technical proposal or method statement" },
  { value: "forms", label: "The bid forms (SBD or MBD)" },
  { value: "pricing", label: "The pricing schedule" },
  { value: "review", label: "A check of what I've already written" },
]

export const BUSINESS_STAGES: Option[] = [
  { value: "registered", label: "A registered company" },
  { value: "sole", label: "A sole proprietor or informal business" },
  { value: "starting", label: "Not registered yet" },
]

export const COMPLIANCE_CHECKS: Option[] = [
  { value: ALL, label: "Everything. Tell me what's missing" },
  { value: "cipc", label: "Company registration (CIPC)" },
  { value: "csd", label: "Supplier database (CSD)" },
  { value: "tax", label: "Tax status (SARS)" },
  { value: "bbbee", label: "B-BBEE certificate or affidavit" },
  { value: "coid", label: "COID letter of good standing" },
  { value: "cidb", label: "CIDB grading" },
]

const values = (options: Option[]) => options.map((option) => option.value) as [string, ...string[]]
const pick = (options: Option[], message: string) => z.array(z.enum(values(options))).min(1, message).max(options.length)
const date = z.union([z.literal(""), z.iso.date("Enter a date.")]).default("")

export const draftingAnswers = z.object({
  /** The tender in the customer's own words, when it isn't one of their saved bids. */
  tender: z.string().trim().max(500, "Keep this under 500 characters.").default(""),
  closing: date,
  help: pick(DRAFT_HELP, "Choose what you need help with."),
})
export const complianceAnswers = z.object({
  stage: z.enum(values(BUSINESS_STAGES), "Choose what describes your business."),
  checks: pick(COMPLIANCE_CHECKS, "Choose what you'd like us to check."),
  deadline: date,
})

/** Ticking "everything" clears the rest, and ticking one of the rest clears "everything". */
export function toggleChoice(current: string[], value: string, on: boolean) {
  if (!on) return current.filter((item) => item !== value)
  return value === ALL ? [ALL] : [...current.filter((item) => item !== ALL && item !== value), value]
}

const day = new Intl.DateTimeFormat("en-ZA", { timeZone: "Africa/Johannesburg", day: "numeric", month: "long", year: "numeric" })
const labels = (options: Option[], chosen: unknown) =>
  Array.isArray(chosen) ? options.filter((option) => chosen.includes(option.value)).map((option) => option.label) : []
const text = (value: unknown) => (typeof value === "string" ? value.trim() : "")
const dateText = (value: unknown) => {
  const parsed = Date.parse(text(value))
  return Number.isNaN(parsed) ? "" : day.format(parsed)
}

/** What was asked for, as rows to read. Empty answers are left out; unknown services just have none. */
export function describeAnswers(slug: string, details: Record<string, unknown>): { label: string; values: string[] }[] {
  const rows =
    slug === "tender-drafting"
      ? [
          { label: "Tender", values: [text(details.tender)] },
          { label: "Closing date", values: [dateText(details.closing)] },
          { label: "Help needed with", values: labels(DRAFT_HELP, details.help) },
        ]
      : slug === "compliance-house"
        ? [
            { label: "Business", values: labels(BUSINESS_STAGES, [details.stage]) },
            { label: "To check", values: labels(COMPLIANCE_CHECKS, details.checks) },
            { label: "Needed by", values: [dateText(details.deadline)] },
          ]
        : []
  return rows.map((row) => ({ ...row, values: row.values.filter(Boolean) })).filter((row) => row.values.length)
}
