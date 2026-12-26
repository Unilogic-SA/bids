import type { MarkupTier, QuoteLine, QuoteProfile } from "./types"

/** The commercial calculator's tiers, by unit cost, in cents. */
export const DEFAULT_MARKUP_TIERS: MarkupTier[] = [
  { up_to: 1_000_000, percent: 25 },
  { up_to: 5_000_000, percent: 20 },
  { up_to: 25_000_000, percent: 15 },
  { up_to: null, percent: 12 }
]

export type PricingRules = Pick<QuoteProfile, "markup_tiers" | "tier_floor" | "round_to_rand">

export const DEFAULT_PRICING_RULES: PricingRules = {
  markup_tiers: DEFAULT_MARKUP_TIERS,
  tier_floor: true,
  round_to_rand: true
}

export function tierIndex(costCents: number, tiers: MarkupTier[]) {
  const index = tiers.findIndex((tier) => tier.up_to === null || costCents < tier.up_to)
  return index === -1 ? tiers.length - 1 : index
}

export function roundPrice(cents: number, toRand: boolean) {
  return toRand ? Math.round(cents / 100) * 100 : Math.round(cents)
}

export function priceFromMarkup(costCents: number, percent: number, toRand: boolean) {
  return Math.max(0, roundPrice((costCents * (100 + percent)) / 100, toRand))
}

/** Markup on cost, to two decimals; null when there is no cost to mark up. */
export function markupFromPrice(costCents: number, priceCents: number) {
  if (costCents <= 0) return null
  return Math.round(((priceCents - costCents) / costCents) * 10000) / 100
}

/**
 * Tier price for one unit. With the floor on, an item just above a tier
 * boundary never sells for less than the dearest item of the tier below
 * (otherwise R10 000 at 20% sells below R9 999 at 25%).
 */
export function tierPrice(costCents: number, rules: PricingRules) {
  const tiers = rules.markup_tiers
  const index = tierIndex(costCents, tiers)
  const percent = tiers[index].percent
  let raw = (costCents * (100 + percent)) / 100
  let floored = false
  if (rules.tier_floor) {
    for (let i = 0; i < index; i++) {
      const boundary = tiers[i].up_to
      if (boundary === null) continue
      const floor = (boundary * (100 + tiers[i].percent)) / 100
      if (floor > raw) {
        raw = floor
        floored = true
      }
    }
  }
  return { index, percent, priceCents: roundPrice(raw, rules.round_to_rand), floored }
}

/** Recalculate a line's sell price and markup from how it is priced. */
export function priceLine(line: QuoteLine, rules: PricingRules): QuoteLine {
  const cost = line.unit_cost_cents
  if (line.pricing === "tier") {
    const tier = tierPrice(cost, rules)
    return {
      ...line,
      unit_price_cents: tier.priceCents,
      markup_percent: tier.floored ? markupFromPrice(cost, tier.priceCents) : tier.percent
    }
  }
  if (line.pricing === "markup") {
    const percent = line.markup_percent ?? 0
    return { ...line, markup_percent: percent, unit_price_cents: priceFromMarkup(cost, percent, rules.round_to_rand) }
  }
  return { ...line, markup_percent: markupFromPrice(cost, line.unit_price_cents) }
}

/** Matches the database: round(quantity × unit cents), half away from zero. */
export function lineAmount(quantity: number, unitCents: number) {
  const hundredths = BigInt(Math.round(quantity * 100))
  return Number((hundredths * BigInt(Math.round(unitCents)) + BigInt(50)) / BigInt(100))
}

export function vatAmount(subtotalCents: number, rate: number | null) {
  if (rate === null) return 0
  const hundredths = BigInt(Math.round(rate * 100))
  return Number((BigInt(subtotalCents) * hundredths + BigInt(5000)) / BigInt(10000))
}

export type QuoteTotals = {
  costCents: number
  subtotalCents: number
  profitCents: number
  vatCents: number
  totalCents: number
  /** Gross profit as a share of the sell price (ex VAT). */
  marginPercent: number | null
  /** Gross profit as a share of cost. */
  markupPercent: number | null
}

export function quoteTotals(lines: QuoteLine[], vatRate: number | null): QuoteTotals {
  let costCents = 0
  let subtotalCents = 0
  for (const line of lines) {
    costCents += lineAmount(line.quantity, line.unit_cost_cents)
    subtotalCents += lineAmount(line.quantity, line.unit_price_cents)
  }
  const profitCents = subtotalCents - costCents
  const vatCents = vatAmount(subtotalCents, vatRate)
  return {
    costCents,
    subtotalCents,
    profitCents,
    vatCents,
    totalCents: subtotalCents + vatCents,
    marginPercent: subtotalCents > 0 ? (profitCents / subtotalCents) * 100 : null,
    markupPercent: costCents > 0 ? (profitCents / costCents) * 100 : null
  }
}

export function lineMarginPercent(line: Pick<QuoteLine, "unit_cost_cents" | "unit_price_cents">) {
  if (line.unit_price_cents <= 0) return null
  return ((line.unit_price_cents - line.unit_cost_cents) / line.unit_price_cents) * 100
}

/**
 * Lines below the margin floor. Pass-through lines are ignored: no cost, or
 * priced at exactly cost on purpose (courier, a supplier's fixed fee).
 */
export function isLowMargin(line: Pick<QuoteLine, "unit_cost_cents" | "unit_price_cents">, floorPercent: number) {
  if (line.unit_cost_cents <= 0 || line.unit_price_cents === line.unit_cost_cents) return false
  const margin = lineMarginPercent(line)
  return margin === null || margin < floorPercent
}

function groupThousands(digits: string) {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, " ")
}

/** South African format with plain spaces: "R 9 375,00" (safe for PDF fonts). */
export function formatRands(cents: number) {
  const negative = cents < 0
  const absolute = Math.abs(Math.round(cents))
  const rands = groupThousands(String(Math.floor(absolute / 100)))
  const fraction = String(absolute % 100).padStart(2, "0")
  return `${negative ? "-" : ""}R ${rands},${fraction}`
}

/** Whole rands for price bands, which have no cents: "R 10 000". */
export function formatWholeRands(cents: number) {
  return `R ${groupThousands(String(Math.round(cents / 100)))}`
}

export function formatPercent(value: number | null, digits = 1) {
  if (value === null || !Number.isFinite(value)) return "–"
  return `${value.toFixed(digits).replace(".", ",").replace(/,0+$/, "")}%`
}

export function formatQuantity(value: number) {
  return String(Math.round(value * 100) / 100).replace(".", ",")
}

/**
 * Parse a typed amount into cents. Accepts "9375", "9 375,50", "R9,375.50"
 * and "9375.5". With one separator type, it is decimal only when followed by
 * one or two digits at the end.
 */
export function parseRandsToCents(input: string): number | null {
  const cleaned = input.replace(/[Rr\s  ]/g, "")
  if (!cleaned) return null
  if (!/^\d[\d.,]*$/.test(cleaned)) return null
  const lastComma = cleaned.lastIndexOf(",")
  const lastDot = cleaned.lastIndexOf(".")
  let whole = cleaned
  let fraction = ""
  const decimalAt = Math.max(lastComma, lastDot)
  if (decimalAt !== -1) {
    const tail = cleaned.slice(decimalAt + 1)
    const mixed = lastComma !== -1 && lastDot !== -1
    if (mixed || (tail.length >= 1 && tail.length <= 2)) {
      whole = cleaned.slice(0, decimalAt)
      fraction = tail
    }
  }
  whole = whole.replace(/[.,]/g, "")
  if (!/^\d+$/.test(whole) || !/^\d{0,2}$/.test(fraction)) return null
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0") || "0")
  return Number.isSafeInteger(cents) && cents <= 100_000_000_000 ? cents : null
}

/** Parse a percentage such as "25", "12,5" or "12.5%". */
export function parsePercent(input: string): number | null {
  const cleaned = input.replace(/[%\s]/g, "").replace(",", ".")
  if (!/^-?\d+(\.\d{1,2})?$/.test(cleaned)) return null
  const value = Number(cleaned)
  return value >= -100 && value <= 100000 ? value : null
}

export function parseQuantity(input: string): number | null {
  const cleaned = input.replace(/\s/g, "").replace(",", ".")
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null
  const value = Number(cleaned)
  return value > 0 && value <= 1_000_000 ? value : null
}

export function tierLabel(tiers: MarkupTier[], index: number) {
  const tier = tiers[index]
  const lower = index === 0 ? null : tiers[index - 1].up_to
  if (tier.up_to === null) return lower === null ? "Any cost" : `${formatWholeRands(lower)} and above`
  if (lower === null) return `Under ${formatWholeRands(tier.up_to)}`
  return `${formatWholeRands(lower)} – ${formatWholeRands(tier.up_to)}`
}
