import { isExpired, todayInSouthAfrica } from "./presentation"
import type { Quote } from "./types"

const DAY = 24 * 60 * 60 * 1000
const days = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY)

export type Expiry = { text: string; tone: "muted" | "warning" | "destructive" }

/** How a quote's validity reads in lists: urgent only while the client still has it. */
export function quoteExpiry(quote: Pick<Quote, "status" | "valid_until">, today = todayInSouthAfrica()): Expiry | null {
  if (!quote.valid_until) return null
  if (quote.status !== "sent") return { text: "", tone: "muted" }
  if (isExpired(quote, today)) return { text: "Expired", tone: "destructive" }
  const left = days(today, quote.valid_until)
  if (left === 0) return { text: "Expires today", tone: "warning" }
  if (left === 1) return { text: "Expires tomorrow", tone: "warning" }
  if (left <= 7) return { text: `Expires in ${left} days`, tone: "warning" }
  return { text: "", tone: "muted" }
}
