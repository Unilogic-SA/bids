import { formatPercent, isLowMargin } from "./pricing"
import { dateInSouthAfrica, formatQuoteDate, todayInSouthAfrica } from "./presentation"
import type { Quote, QuoteProfile } from "./types"

export type ReadinessIssue = { id: string; message: string }
export type Readiness = { blockers: ReadinessIssue[]; warnings: ReadinessIssue[] }

/** A light check for typos, not full validation: name@domain.tld. */
export const looksLikeEmail = (value: string) => /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(value.trim())

const plural = (count: number, one: string, many: string) => (count === 1 ? `1 ${one}` : `${count} ${many}`)

/**
 * What stands between a quote and the client. Blockers stop "Mark as sent"
 * and the PDF; warnings ask for a second look.
 */
export function quoteReadiness(
  quote: Pick<Quote, "client_name" | "client_email" | "lines" | "vat_rate" | "issue_date" | "valid_until">,
  profile: Pick<QuoteProfile, "business_name" | "vat_number" | "vat_registered" | "low_margin_percent">,
  today = todayInSouthAfrica(),
  /** The linked bid's closing time, when the quote is for a bid. */
  bidClosingAt: string | null = null
): Readiness {
  const blockers: ReadinessIssue[] = []
  const warnings: ReadinessIssue[] = []
  if (!quote.client_name.trim()) blockers.push({ id: "client", message: "Add the client's name." })
  const priced = quote.lines.filter((line) => line.item.trim() && line.unit_price_cents > 0)
  if (!priced.length) blockers.push({ id: "lines", message: "Add at least one line with an item and a price." })
  const unnamed = quote.lines.filter((line) => !line.item.trim()).length
  if (unnamed) blockers.push({ id: "unnamed", message: `Name every line: ${plural(unnamed, "line has", "lines have")} no item.` })
  if (quote.valid_until && quote.valid_until < quote.issue_date)
    blockers.push({ id: "dates", message: "Valid until is before the quote date." })

  if (quote.vat_rate !== null && !profile.vat_number.trim())
    warnings.push({ id: "vat-number", message: "VAT is added, but no VAT number is set in Quote settings, so none prints." })
  if (quote.vat_rate === null && profile.vat_registered)
    warnings.push({ id: "vat-off", message: "VAT is off on this quote, but your business is VAT registered." })
  if (!profile.business_name.trim())
    warnings.push({ id: "business", message: "Your business details are not set, so the From block is empty." })
  const low = quote.lines.filter((line) => isLowMargin(line, profile.low_margin_percent)).length
  if (low) warnings.push({ id: "margin", message: `${plural(low, "line is", "lines are")} below your ${formatPercent(profile.low_margin_percent)} margin warning.` })
  const free = quote.lines.filter((line) => line.item.trim() && line.unit_cost_cents <= 0).length
  if (free) warnings.push({ id: "cost", message: `${plural(free, "line has", "lines have")} no cost, so the margin cannot be checked.` })
  if (!quote.client_email.trim()) warnings.push({ id: "email", message: "No client email on the quote." })
  else if (!looksLikeEmail(quote.client_email)) warnings.push({ id: "email-format", message: "The client email looks incomplete." })
  if (quote.valid_until && quote.valid_until < today) warnings.push({ id: "expired", message: "Valid until has already passed." })
  const closing = dateInSouthAfrica(bidClosingAt)
  if (closing && quote.issue_date > closing)
    warnings.push({ id: "after-closing", message: `This quote is dated after the bid closed on ${formatQuoteDate(closing)}.` })
  else if (closing && quote.valid_until && quote.valid_until < closing)
    warnings.push({ id: "valid-before-closing", message: "Valid until is before the bid closes, so the quote may lapse before it's evaluated." })
  return { blockers, warnings }
}
