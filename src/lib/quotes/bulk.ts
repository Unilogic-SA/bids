import { quoteLabel } from "./presentation"
import type { Readiness } from "./readiness"
import type { Quote, QuoteChanges, QuoteStatus, QuoteSummary } from "./types"

/** Quotes one server action changes. Cloudflare allows 50 calls out per request, and a conflict needs two. */
export const QUOTE_BATCH = 10
/** Quotes read whole at once: one page of the list. */
export const QUOTE_READ_LIMIT = 50

/** What changing a quote needs to know about it: from the list, or from the whole quote. */
export type QuoteRow = Pick<QuoteSummary, "id" | "version" | "number" | "revision" | "status" | "total_cents" | "workspace_bid_id">

/** What choosing a status would do to these quotes, so the list knows what to ask first. */
export function statusChange<T extends Pick<QuoteRow, "status">>(quotes: T[], status: QuoteStatus) {
  const changed = quotes.filter((quote) => quote.status !== status)
  return {
    changed,
    /** Drafts about to reach the client: checked first, then locked. */
    sends: status === "sent" ? changed.filter((quote) => quote.status === "draft") : [],
    /** Quotes the client has, about to be editable again. */
    unlocks: status === "draft" ? changed : []
  }
}

export type ChangeResult = {
  /** Quotes that changed: as they were, and as saved (null once deleted). */
  done: { before: QuoteRow; after: QuoteSummary | null }[]
  failed: Set<string>
  message: string
}

/**
 * Changes quotes a batch at a time, each from the version on screen, so nothing
 * newer is overwritten. A failure doesn't stop the rest. Null when the account
 * changed part-way.
 */
export async function changeQuotes(
  quotes: QuoteRow[],
  save: (quotes: { id: string; version: number }[]) => Promise<QuoteChanges>,
  current: () => boolean
): Promise<ChangeResult | null> {
  const result: ChangeResult = { done: [], failed: new Set(), message: "" }
  for (let start = 0; start < quotes.length; start += QUOTE_BATCH) {
    if (!current()) return null
    const batch = quotes.slice(start, start + QUOTE_BATCH)
    const saved = await save(batch.map(({ id, version }) => ({ id, version }))).catch((): QuoteChanges => ({ ok: false, message: "Check your connection and try again." }))
    if (!current()) return null
    const answers = new Map(saved.ok ? saved.changes.map((change) => [change.id, change]) : [])
    for (const quote of batch) {
      const answer = answers.get(quote.id)
      if (answer?.ok) result.done.push({ before: quote, after: answer.quote })
      else {
        result.failed.add(quote.id)
        result.message = answer ? answer.message : saved.ok ? "Try again." : saved.message
      }
    }
  }
  return result
}

/** To put changed quotes back: those that had the same status together, at the version they have now. */
export function undoStatus(done: ChangeResult["done"]) {
  const groups = new Map<QuoteStatus, QuoteRow[]>()
  for (const { before, after } of done) if (after) groups.set(before.status, [...(groups.get(before.status) ?? []), after])
  return [...groups].map(([status, quotes]) => ({ status, quotes }))
}

export type CheckedQuote = { quote: Quote; readiness: Readiness }

/** Quotes that share a warning on one line, so a missing VAT number isn't said ten times. */
export function sharedWarnings(checked: CheckedQuote[]) {
  const shared = new Map<string, string[]>()
  for (const { quote, readiness } of checked) for (const { message } of readiness.warnings) shared.set(message, [...(shared.get(message) ?? []), quoteLabel(quote)])
  return [...shared].map(([message, labels]) => ({ message, labels }))
}

/** "110958, 110959 and 110960", or the first two "and 4 more". */
export function listLabels(labels: string[], most = 3) {
  if (labels.length === 1) return labels[0]
  if (labels.length <= most) return `${labels.slice(0, -1).join(", ")} and ${labels.at(-1)}`
  return `${labels.slice(0, most - 1).join(", ")} and ${labels.length - most + 1} more`
}

/** The part of a quote the list shows. */
export function summarizeQuote(quote: Quote): QuoteSummary {
  const { id, number, revision, workspace_bid_id, status, issue_date, valid_until, subject, client_name, cost_cents, subtotal_cents, total_cents, version, updated_at } = quote
  return { id, number, revision, workspace_bid_id, status, issue_date, valid_until, subject, client_name, cost_cents, subtotal_cents, total_cents, version, updated_at }
}
