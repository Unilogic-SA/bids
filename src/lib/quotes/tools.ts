import { lineAmount, parseQuantity, parseRandsToCents, priceLine, type PricingRules } from "./pricing"
import type { QuoteLine } from "./types"

export type TargetResult = { lines: QuoteLine[]; percent: number; subtotalCents: number }

/**
 * Price every costed line at one markup so the quote lands as close as
 * rounding allows to `targetCents` (ex VAT). Lines without a cost keep their
 * price. Null when no line has a cost or the target is below what the
 * uncosted lines already add up to.
 */
export function priceToTarget(lines: QuoteLine[], targetCents: number, rules: PricingRules): TargetResult | null {
  const costed = lines.filter((line) => line.unit_cost_cents > 0)
  if (!costed.length || targetCents <= 0) return null
  const fixed = lines.filter((line) => line.unit_cost_cents <= 0).reduce((sum, line) => sum + lineAmount(line.quantity, line.unit_price_cents), 0)
  const cost = costed.reduce((sum, line) => sum + lineAmount(line.quantity, line.unit_cost_cents), 0)
  if (targetCents - fixed <= 0) return null
  const apply = (percent: number) => {
    const priced = lines.map((line) => (line.unit_cost_cents > 0 ? priceLine({ ...line, pricing: "markup", markup_percent: percent }, rules) : line))
    return { lines: priced, percent, subtotalCents: priced.reduce((sum, line) => sum + lineAmount(line.quantity, line.unit_price_cents), 0) }
  }
  const start = Math.round(((targetCents - fixed) / cost - 1) * 10000) / 100
  let best = apply(start)
  // Rounding to the rand can push the total off; try nearby markups (0.01%
  // steps) and keep the closest, preferring the one that does not overshoot.
  for (let step = 1; step <= 200; step++) {
    for (const percent of [start - step / 100, start + step / 100]) {
      if (percent < -100) continue
      const candidate = apply(Math.round(percent * 100) / 100)
      const gap = Math.abs(candidate.subtotalCents - targetCents), bestGap = Math.abs(best.subtotalCents - targetCents)
      if (gap < bestGap || (gap === bestGap && candidate.subtotalCents < best.subtotalCents)) best = candidate
    }
    if (best.subtotalCents === targetCents) break
  }
  return best
}

export type PastedLines = { lines: Array<Pick<QuoteLine, "item" | "description" | "quantity" | "unit_cost_cents">>; skipped: number[] }

const HEADERS: Array<[keyof PastedLines["lines"][number], RegExp]> = [
  ["quantity", /^(qty|quantity|units?|no\.?|count)$/i],
  ["unit_cost_cents", /(cost|price|unit|amount|rate|excl?)/i],
  ["description", /^(desc|description|details?|specs?|specification)$/i],
  ["item", /^(item|name|product|service|line|part)/i]
]

/**
 * Rows copied from Excel or Google Sheets (tab separated). A header row maps
 * columns by name; without one the columns are read as: item; item, cost;
 * item, quantity, cost; or item, description, quantity, cost. Rows that
 * cannot be read are reported by row number (1-based) and left out.
 */
export function parsePastedLines(text: string): PastedLines {
  const rows = text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((row) => row.split("\t").map((cell) => cell.trim()))
    .filter((cells) => cells.some(Boolean))
  if (!rows.length) return { lines: [], skipped: [] }
  let columns: Partial<Record<keyof PastedLines["lines"][number], number>> = {}
  let body = rows
  let offset = 1
  const header = rows[0]
  const mapped: typeof columns = {}
  header.forEach((cell, index) => {
    const match = HEADERS.find(([key, pattern]) => mapped[key] === undefined && pattern.test(cell))
    if (match) mapped[match[0]] = index
  })
  if (mapped.item !== undefined && Object.keys(mapped).length >= 2 && header.every((cell) => !cell || parseRandsToCents(cell) === null)) {
    columns = mapped
    body = rows.slice(1)
    offset = 2
  } else {
    const width = Math.max(...rows.map((row) => row.length))
    columns =
      width >= 4 ? { item: 0, description: 1, quantity: 2, unit_cost_cents: 3 }
      : width === 3 ? { item: 0, quantity: 1, unit_cost_cents: 2 }
      : width === 2 ? { item: 0, unit_cost_cents: 1 }
      : { item: 0 }
  }
  const lines: PastedLines["lines"] = []
  const skipped: number[] = []
  body.forEach((row, index) => {
    const cell = (key: keyof PastedLines["lines"][number]) => (columns[key] === undefined ? "" : row[columns[key] as number] ?? "")
    const item = cell("item").slice(0, 300)
    const quantity = cell("quantity") ? parseQuantity(cell("quantity")) : 1
    const cost = cell("unit_cost_cents") ? parseRandsToCents(cell("unit_cost_cents")) : 0
    if (!item || quantity === null || cost === null) {
      skipped.push(index + offset)
      return
    }
    lines.push({ item, description: cell("description").slice(0, 2000), quantity, unit_cost_cents: cost })
  })
  return { lines, skipped }
}
