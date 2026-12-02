import { isExpired, todayInSouthAfrica } from "./presentation"
import type { Quote, QuoteStatus } from "./types"

export type QuoteStatRow = { number: number; revision: number; status: QuoteStatus; valid_until: string | null; total_cents: number; updated_at: string }

export type QuoteStats = {
  /** Sent quotes still inside their validity. */
  openCents: number
  openCount: number
  /** Open quotes that lapse within the next 7 days. */
  expiringCount: number
  /** Accepted quotes last changed this calendar month (South African time). */
  acceptedMonthCents: number
  acceptedMonthCount: number
  /** Accepted out of accepted plus declined, or null before any decision. */
  winRate: number | null
}

const DAY = 24 * 60 * 60 * 1000
const days = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY)

/** Pipeline numbers for the quotes list. Only the latest revision of each number counts. */
export function quoteStats(rows: QuoteStatRow[], today = todayInSouthAfrica()): QuoteStats {
  const latest = new Map<number, QuoteStatRow>()
  for (const row of rows) {
    const current = latest.get(row.number)
    if (!current || row.revision > current.revision) latest.set(row.number, row)
  }
  const stats: QuoteStats = { openCents: 0, openCount: 0, expiringCount: 0, acceptedMonthCents: 0, acceptedMonthCount: 0, winRate: null }
  let accepted = 0
  let declined = 0
  const month = today.slice(0, 7)
  for (const row of latest.values()) {
    if (row.status === "sent" && !isExpired(row, today)) {
      stats.openCents += row.total_cents
      stats.openCount++
      if (row.valid_until && days(today, row.valid_until) <= 7) stats.expiringCount++
    }
    if (row.status === "accepted") {
      accepted++
      if (todayInSouthAfrica(new Date(row.updated_at)).slice(0, 7) === month) {
        stats.acceptedMonthCents += row.total_cents
        stats.acceptedMonthCount++
      }
    }
    if (row.status === "declined") declined++
  }
  stats.winRate = accepted + declined ? (accepted / (accepted + declined)) * 100 : null
  return stats
}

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
