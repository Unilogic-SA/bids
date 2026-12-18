import { formatQuantity, formatRands, isLowMargin, lineAmount } from "./pricing"
import { normalizeTenderTitle } from "@/lib/tenders/presentation"
import type { Quote, QuoteBidLink, QuoteLine } from "./types"

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

/** "2026-11-13" → "13 Nov 2026", read as a calendar date (no time zone shift). */
export function formatQuoteDate(value: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}/.test(value)) return ""
  const [year, month, day] = value.slice(0, 10).split("-").map(Number)
  return `${day} ${MONTHS[month - 1]} ${year}`
}

/** Today's calendar date in South Africa, as YYYY-MM-DD. */
export function todayInSouthAfrica(now = new Date()) {
  return new Date(now.getTime() + 2 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

/** The South African calendar date of a timestamp, as YYYY-MM-DD. */
export function dateInSouthAfrica(value: string | null | undefined) {
  const time = value ? Date.parse(value) : NaN
  return Number.isNaN(time) ? null : todayInSouthAfrica(new Date(time))
}

export function isExpired(quote: Pick<Quote, "status" | "valid_until">, today = todayInSouthAfrica()) {
  return quote.status === "sent" && Boolean(quote.valid_until) && (quote.valid_until as string) < today
}

/**
 * A subject started from a bid, "<reference> – <description>", with the
 * description in sentence case when the tender shouts it in capitals.
 */
export function tidyBidSubject(subject: string) {
  const at = subject.indexOf(" – ")
  // A bare reference stays as the buyer wrote it.
  if (at === -1) return subject
  const description = subject.slice(at + 3)
  return `${subject.slice(0, at)} – ${normalizeTenderTitle(description) || description}`.slice(0, 500)
}

/**
 * The subject a quote takes from its bid, as when it is started from the bid:
 * the tender number first, since that is how the buyer matches the quote to
 * their request, then the description.
 */
export function bidSubject(bid: Pick<QuoteBidLink, "tender_no" | "title">) {
  const reference = bid.tender_no?.trim() || ""
  const title = bid.title.replace(/\s+/g, " ").trim()
  // "Saved tender" is the link's placeholder when the bid has neither.
  const description = title && title !== "Saved tender" && title.toLowerCase() !== reference.toLowerCase() ? title : ""
  return tidyBidSubject([reference, description].filter(Boolean).join(" – ")).slice(0, 500)
}

export function pricingLabel(line: Pick<QuoteLine, "pricing">) {
  return line.pricing === "tier" ? "Tier" : line.pricing === "markup" ? "Markup" : "Price"
}

/** "110958", or "110958 Rev 2" for a revision. */
export function quoteLabel(quote: Pick<Quote, "number" | "revision">) {
  return quote.revision > 1 ? `${quote.number} Rev ${quote.revision}` : String(quote.number)
}

export function quoteFileName(quote: Pick<Quote, "number" | "revision">) {
  return `Quote ${quoteLabel(quote)}.pdf`
}

/** What a line's phone row shows: "Laptop", "2 × R 1 250,00", the amount and the margin flag. */
export function lineRowSummary(line: QuoteLine, lowMarginPercent: number) {
  const unnamed = !line.item.trim()
  return {
    name: unnamed ? "Unnamed item" : line.item.trim(),
    unnamed,
    detail: `${formatQuantity(line.quantity)} × ${formatRands(line.unit_price_cents)}`,
    amount: formatRands(lineAmount(line.quantity, line.unit_price_cents)),
    low: isLowMargin(line, lowMarginPercent)
  }
}
