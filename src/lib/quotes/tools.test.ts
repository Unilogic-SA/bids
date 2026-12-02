import assert from "node:assert/strict"
import { test } from "node:test"
import { sameValue, canonicalLine } from "./lines"
import { DEFAULT_PRICING_RULES, lineAmount } from "./pricing"
import { parsePastedLines, priceToTarget } from "./tools"
import type { QuoteLine } from "./types"

const rules = DEFAULT_PRICING_RULES
let n = 0
const line = (overrides: Partial<QuoteLine> = {}): QuoteLine => ({
  id: `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`,
  item: "Item", description: "", quantity: 1, unit_cost_cents: 0, unit_price_cents: 0, markup_percent: null, pricing: "tier",
  ...overrides
})
const subtotal = (lines: QuoteLine[]) => lines.reduce((sum, item) => sum + lineAmount(item.quantity, item.unit_price_cents), 0)

test("a target total spreads one markup over costed lines and leaves pass-through lines alone", () => {
  const courier = line({ unit_cost_cents: 0, unit_price_cents: 45000, pricing: "price" })
  const lines = [line({ unit_cost_cents: 1000000, quantity: 2 }), line({ unit_cost_cents: 250000, quantity: 3 }), courier]
  const result = priceToTarget(lines, 3500000, rules)
  assert.ok(result)
  assert.equal(result.lines[2], courier)
  assert.ok(result.lines.slice(0, 2).every((item) => item.pricing === "markup" && item.markup_percent === result.percent))
  assert.equal(result.subtotalCents, subtotal(result.lines))
  assert.ok(Math.abs(result.subtotalCents - 3500000) <= 500, `lands near the target: ${result.subtotalCents}`)
  assert.ok(result.subtotalCents <= 3500000 || Math.abs(result.subtotalCents - 3500000) < 100)
  const exact = priceToTarget([line({ unit_cost_cents: 100000 })], 118000, rules)
  assert.equal(exact?.subtotalCents, 118000)
  assert.equal(exact?.percent, 18)
  assert.equal(priceToTarget([courier], 100000, rules), null)
  assert.equal(priceToTarget(lines, 40000, rules), null)
  const below = priceToTarget([line({ unit_cost_cents: 100000 })], 90000, rules)
  assert.equal(below?.percent, -10)
})

test("pasted rows read with or without a header row", () => {
  assert.deepEqual(parsePastedLines("Dell laptop\t16GB\t12\tR 10 400,00\nCourier\t\t1\t450"), {
    lines: [
      { item: "Dell laptop", description: "16GB", quantity: 12, unit_cost_cents: 1040000 },
      { item: "Courier", description: "", quantity: 1, unit_cost_cents: 45000 }
    ],
    skipped: []
  })
  assert.deepEqual(parsePastedLines("Qty\tProduct\tUnit cost\n2\tMonitor\t3 500\nx\tBad\t1\n1\tCable\tabc"), {
    lines: [{ item: "Monitor", description: "", quantity: 2, unit_cost_cents: 350000 }],
    skipped: [3, 4]
  })
  assert.deepEqual(parsePastedLines("Item one\nItem two\n\n").lines.map((item) => [item.item, item.quantity, item.unit_cost_cents]), [["Item one", 1, 0], ["Item two", 1, 0]])
  assert.deepEqual(parsePastedLines("Router\t1250,50").lines[0], { item: "Router", description: "", quantity: 1, unit_cost_cents: 125050 })
  assert.deepEqual(parsePastedLines(""), { lines: [], skipped: [] })
})

test("lines compare equal whatever order the database returns their keys in", () => {
  const original = line({ unit_cost_cents: 750000, unit_price_cents: 937500, markup_percent: 25, supplier: "" })
  const fromDatabase = Object.fromEntries(Object.entries(canonicalLine(original)).reverse()) as unknown as QuoteLine
  assert.notEqual(JSON.stringify([original]), JSON.stringify([fromDatabase]))
  assert.ok(sameValue([canonicalLine(original)], [canonicalLine(fromDatabase)]))
  assert.ok(sameValue([canonicalLine(original)], [fromDatabase]))
  assert.ok(!sameValue([original], [{ ...fromDatabase, quantity: 2 }]))
  assert.equal("supplier" in canonicalLine(original), false)
})
