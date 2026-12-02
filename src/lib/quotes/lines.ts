import type { QuoteLine } from "./types"

/**
 * A line with its keys in one fixed order and numbers as numbers. Postgres
 * stores jsonb with its own key order, so comparing lines as JSON text only
 * works after both sides go through this (1 Dec 2026: an editor compared raw
 * JSON, never saw its own save land and re-saved one quote 789 times).
 */
export function canonicalLine(line: QuoteLine): QuoteLine {
  const out: QuoteLine = {
    id: line.id,
    item: line.item ?? "",
    description: line.description ?? "",
    quantity: Number(line.quantity),
    unit_cost_cents: Number(line.unit_cost_cents),
    unit_price_cents: Number(line.unit_price_cents),
    markup_percent: line.markup_percent === null || line.markup_percent === undefined ? null : Number(line.markup_percent),
    pricing: line.pricing
  }
  if (line.supplier) out.supplier = line.supplier
  return out
}

function stable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stable)
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.keys(value as Record<string, unknown>)
        .filter((key) => (value as Record<string, unknown>)[key] !== undefined)
        .sort()
        .map((key) => [key, stable((value as Record<string, unknown>)[key])])
    )
  return value
}

/** Deep equality that ignores key order and undefined keys. */
export function sameValue(a: unknown, b: unknown) {
  return JSON.stringify(stable(a)) === JSON.stringify(stable(b))
}
