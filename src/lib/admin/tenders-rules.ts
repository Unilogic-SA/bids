/** Pure rules for the admin Tenders pages, shared with tests. */

export const SYNC_RUNS_SHOWN = 30
export const LOOKUP_LIMIT = 20

/** OCIDs and tender numbers are short and printable; anything else isn't a lookup. */
export function parseLookup(value: string | string[] | undefined) {
  const raw = (Array.isArray(value) ? value[0] : value) ?? ""
  return raw.replace(/\s+/g, " ").trim().slice(0, 120)
}

/** A LIKE pattern that matches the text anywhere, with % and _ taken literally. */
export function containsPattern(text: string) {
  return `%${text.replace(/[\\%_]/g, (char) => `\\${char}`)}%`
}

/** An OCID as the route receives it, or null when it can't be one. */
export function parseOcid(value: string) {
  let decoded: string
  try {
    decoded = decodeURIComponent(value)
  } catch {
    return null
  }
  return /^[A-Za-z0-9_.:-]{1,250}$/.test(decoded) ? decoded : null
}

/** What the notice is about, as the site shows it. Its own title is often only the number. */
export function tenderName(tender: { tender_no?: unknown; title?: unknown; title_snippet?: unknown; bid_description?: unknown }) {
  return [tender.bid_description, tender.title_snippet, tender.title, tender.tender_no].map((value) => (typeof value === "string" ? value.trim() : "")).find(Boolean) || "Tender"
}

export type RefreshOutcome = { started: true } | { started: false; reason: string; retry_after?: string }

/** What admin sees after pressing Refresh now. */
export function refreshMessage(outcome: RefreshOutcome, formatTime: (iso: string) => string) {
  if (outcome.started) return "Refresh started. The new run shows here within a minute."
  const after = outcome.retry_after ? ` Try again after ${formatTime(outcome.retry_after)}.` : ""
  switch (outcome.reason) {
    case "recent_request":
      return `A refresh was requested in the last 10 minutes.${after}`
    case "run_in_progress":
      return `A run is going or started in the last 10 minutes.${after}`
    case "not_configured":
      return "The sync secret isn't set up in the database, so a refresh can't start."
    default:
      return "The refresh couldn't start. Try again."
  }
}

/** Why a refresh failed, in plain words. Anything new shows as it was recorded. */
export function syncProblem(message: string) {
  if (/tender sources unavailable/i.test(message)) return "Neither government tender site responded properly."
  if (/did not record completion/i.test(message)) return "It stopped before it finished."
  if (/statement timeout/i.test(message)) return "The database took too long."
  if (/signal has been aborted/i.test(message)) return "The government tender site took too long."
  if (/^HTTP \d/i.test(message)) return "The government tender site answered with an error."
  if (/<html|<!doctype/i.test(message)) return "The database answered with an error."
  return message.length > 200 ? `${message.slice(0, 200)}…` : message
}

export function syncRunDuration(startedAt: string, completedAt: string | null) {
  if (!completedAt) return null
  const seconds = Math.max(0, Math.round((new Date(completedAt).getTime() - new Date(startedAt).getTime()) / 1000))
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`
}

export const PROVINCES = ["National", "Gauteng", "Western Cape", "KwaZulu-Natal", "Eastern Cape", "Free State", "Limpopo", "Mpumalanga", "North West", "Northern Cape"] as const

/** What admin last changed on a notice, as stored in tender_overrides. */
export type TenderOverride = {
  hidden_at: string | null
  province: string | null
  industry: string | null
  reason: string | null
  source_province: string | null
  source_industry: string | null
  updated_at: string
}

/** Industry choices: every source value the filters know, plus the notice's own. */
export function industryOptions(known: string[], current: string | null | undefined) {
  const values = new Set(known)
  if (current) values.add(current)
  return [...values].sort((a, b) => a.localeCompare(b))
}
