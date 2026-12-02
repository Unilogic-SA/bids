import {
  formatPercent,
  formatQuantity,
  formatRands,
  lineAmount,
  quoteTotals,
  tierIndex,
  tierLabel
} from "./pricing"
import { normalizeTenderTitle } from "@/lib/tenders/presentation"
import type { MarkupTier, Quote, QuoteLine } from "./types"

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

/**
 * Plain-text breakdown for ClickUp, in the commercial calculator's format plus
 * the totals the calculator did not have.
 */
export function quoteBreakdown(quote: Pick<Quote, "number" | "revision" | "issue_date" | "client_name" | "subject" | "lines" | "vat_rate">, tiers: MarkupTier[]) {
  const totals = quoteTotals(quote.lines, quote.vat_rate)
  const out: string[] = [`Quote ${quoteLabel(quote)}`, `Quote Date: ${formatQuoteDate(quote.issue_date)}`]
  if (quote.client_name) out.push(`Client: ${quote.client_name}`)
  if (quote.subject) out.push(`Subject: ${quote.subject}`)
  out.push("")
  for (const line of quote.lines) {
    const markup =
      line.pricing === "tier"
        ? `${formatPercent(line.markup_percent, 2)} (tier: ${tierLabel(tiers, tierIndex(line.unit_cost_cents, tiers))})`
        : `${formatPercent(line.markup_percent, 2)} (${line.pricing === "markup" ? "manual" : "from price"})`
    out.push(line.item || "Untitled item")
    if (line.supplier) out.push(`• Supplier: ${line.supplier}`)
    out.push(`• Cost Price: ${formatRands(line.unit_cost_cents)}`)
    out.push(`• Markup: ${markup}`)
    out.push(`• Unit Price: ${formatRands(line.unit_price_cents)}`)
    out.push(`• Quantity: ${formatQuantity(line.quantity)}x`)
    out.push(`• Line Total: ${formatRands(lineAmount(line.quantity, line.unit_price_cents))}`)
    out.push("")
  }
  out.push(`Total Cost: ${formatRands(totals.costCents)}`)
  out.push(`Gross Profit: ${formatRands(totals.profitCents)} (margin ${formatPercent(totals.marginPercent)})`)
  if (quote.vat_rate !== null) {
    out.push(`Subtotal: ${formatRands(totals.subtotalCents)}`)
    out.push(`VAT ${formatPercent(quote.vat_rate)}: ${formatRands(totals.vatCents)}`)
  }
  out.push(`Grand Total: ${formatRands(totals.totalCents)}`)
  return out.join("\n")
}
