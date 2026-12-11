import type { BidOutcome } from "@/lib/workspace/types"
import { quoteLabel } from "./presentation"
import type { BidQuote, QuoteResult, QuoteStatus } from "./types"

/** What recording a bid's outcome offers to do to its sent quote, if anything. */
export function outcomeQuoteOffer(outcome: BidOutcome | null | undefined, quote: BidQuote | null | undefined) {
  // Drafts, settled quotes and undoing an outcome leave the quote alone.
  if (!outcome || !quote || quote.status !== "sent") return null
  const status: QuoteStatus = outcome === "won" ? "accepted" : "declined"
  return { quote, status, label: `Also mark Quote ${quoteLabel(quote)} as ${status}` }
}

/**
 * After the bid's outcome is saved: move the quote along at its current
 * version. Returns the message to show when that fails; the outcome stays.
 */
export async function followOutcome(
  offer: NonNullable<ReturnType<typeof outcomeQuoteOffer>>,
  update: (id: string, version: number, status: QuoteStatus) => Promise<QuoteResult>
) {
  let result: QuoteResult
  try {
    result = await update(offer.quote.id, offer.quote.version, offer.status)
  } catch {
    result = { ok: false, code: "unavailable", message: "" }
  }
  return result.ok ? null : `The bid was updated, but Quote ${quoteLabel(offer.quote)} wasn't. Open the quote to change it.`
}
