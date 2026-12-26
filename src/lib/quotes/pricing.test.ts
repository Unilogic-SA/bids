import assert from "node:assert/strict"
import { test } from "node:test"
import {
  DEFAULT_PRICING_RULES,
  formatPercent,
  formatQuantity,
  formatRands,
  isLowMargin,
  lineAmount,
  markupFromPrice,
  parsePercent,
  parseQuantity,
  parseRandsToCents,
  priceLine,
  quoteTotals,
  tierLabel,
  tierPrice,
  vatAmount
} from "./pricing"
import type { QuoteLine } from "./types"

const rules = DEFAULT_PRICING_RULES
const noFloor = { ...rules, tier_floor: false }
const line = (overrides: Partial<QuoteLine> = {}): QuoteLine => ({
  id: "11111111-1111-4111-8111-111111111111",
  item: "Item",
  description: "",
  quantity: 1,
  unit_cost_cents: 0,
  unit_price_cents: 0,
  markup_percent: null,
  pricing: "tier",
  ...overrides
})

test("quote 110957 reproduces: R7 500 at the 25% tier sells for R9 375,00", () => {
  const priced = priceLine(line({ unit_cost_cents: 750000 }), rules)
  assert.equal(priced.unit_price_cents, 937500)
  assert.equal(priced.markup_percent, 25)
  assert.equal(formatRands(priced.unit_price_cents), "R 9 375,00")
})

test("tiers match the commercial calculator by unit cost, rounded to the rand", () => {
  const cases: Array<[number, number, number]> = [
    [999900, 25, 1249900],
    [1000000, 20, 1200000],
    [4999900, 20, 5999900],
    [5000000, 15, 5750000],
    [24999900, 15, 28749900],
    [25000000, 12, 28000000],
    [12345, 25, 15400]
  ]
  for (const [cost, percent, price] of cases) {
    const result = tierPrice(cost, noFloor)
    assert.equal(result.percent, percent, `percent for ${cost}`)
    assert.equal(result.priceCents, price, `price for ${cost}`)
  }
})

test("the floor stops a dearer item selling for less just above a boundary", () => {
  assert.deepEqual(
    [999900, 1000000, 1040000, 1050000].map((cost) => tierPrice(cost, rules).priceCents),
    [1249900, 1250000, 1250000, 1260000]
  )
  assert.equal(tierPrice(5000000, rules).priceCents, 6000000)
  assert.equal(tierPrice(25000000, rules).priceCents, 28750000)
  assert.equal(tierPrice(30000000, rules).priceCents, 33600000)
  for (let cost = 0; cost < 40000000; cost += 9973) {
    assert.ok(tierPrice(cost + 9973, rules).priceCents >= tierPrice(cost, rules).priceCents, `monotonic at ${cost}`)
  }
  const floored = priceLine(line({ unit_cost_cents: 1000000 }), rules)
  assert.equal(floored.markup_percent, 25)
  assert.equal(priceLine(line({ unit_cost_cents: 1020000 }), rules).markup_percent, 22.55)
})

test("manual markup and typed sell price stay consistent", () => {
  const markup = priceLine(line({ unit_cost_cents: 100000, pricing: "markup", markup_percent: 18 }), rules)
  assert.equal(markup.unit_price_cents, 118000)
  const price = priceLine(line({ unit_cost_cents: 100000, pricing: "price", unit_price_cents: 115050 }), rules)
  assert.equal(price.unit_price_cents, 115050)
  assert.equal(price.markup_percent, 15.05)
  assert.equal(markupFromPrice(0, 5000), null)
  const passThrough = priceLine(line({ unit_cost_cents: 25000, pricing: "markup", markup_percent: 0 }), rules)
  assert.equal(passThrough.unit_price_cents, 25000)
  const cents = priceLine(line({ unit_cost_cents: 12345, pricing: "markup", markup_percent: 10 }), { ...rules, round_to_rand: false })
  assert.equal(cents.unit_price_cents, 13580)
})

test("totals, VAT and margin follow the database's rounding", () => {
  assert.equal(lineAmount(1.5, 110001), 165002)
  assert.equal(lineAmount(0.33, 101), 33)
  assert.equal(lineAmount(1000000, 100000000000), 100000000000000000)
  assert.equal(vatAmount(1102502, 15), 165375)
  assert.equal(vatAmount(1000, null), 0)
  const totals = quoteTotals(
    [
      line({ unit_cost_cents: 750000, unit_price_cents: 937500 }),
      line({ quantity: 1.5, unit_cost_cents: 100000, unit_price_cents: 110001 })
    ],
    15
  )
  assert.equal(totals.costCents, 900000)
  assert.equal(totals.subtotalCents, 1102502)
  assert.equal(totals.profitCents, 202502)
  assert.equal(totals.vatCents, 165375)
  assert.equal(totals.totalCents, 1267877)
  assert.equal(totals.marginPercent?.toFixed(2), "18.37")
  assert.equal(totals.markupPercent?.toFixed(2), "22.50")
  assert.deepEqual(quoteTotals([], null), { costCents: 0, subtotalCents: 0, profitCents: 0, vatCents: 0, totalCents: 0, marginPercent: null, markupPercent: null })
})

test("low-margin warnings ignore pass-through lines priced at cost", () => {
  assert.equal(isLowMargin({ unit_cost_cents: 100000, unit_price_cents: 105000 }, 10), true)
  assert.equal(isLowMargin({ unit_cost_cents: 100000, unit_price_cents: 125000 }, 10), false)
  assert.equal(isLowMargin({ unit_cost_cents: 0, unit_price_cents: 5000 }, 10), false)
  assert.equal(isLowMargin({ unit_cost_cents: 100000, unit_price_cents: 0 }, 10), true)
  assert.equal(isLowMargin({ unit_cost_cents: 45000, unit_price_cents: 45000 }, 10), false)
  assert.equal(isLowMargin({ unit_cost_cents: 45000, unit_price_cents: 44000 }, 10), true)
})

test("amounts, percentages and quantities parse the ways people type them", () => {
  const cases: Array<[string, number | null]> = [
    ["9375", 937500],
    ["R 9 375,00", 937500],
    ["9 375,5", 937550],
    ["R9,375.50", 937550],
    ["9.375,50", 937550],
    ["9,375", 937500],
    ["1.234.567", 123456700],
    ["0", 0],
    ["", null],
    ["abc", null],
    ["-5", null],
    ["9,375.505", null]
  ]
  for (const [input, cents] of cases) assert.equal(parseRandsToCents(input), cents, input)
  assert.equal(parsePercent("12,5%"), 12.5)
  assert.equal(parsePercent("25"), 25)
  assert.equal(parsePercent("x"), null)
  assert.equal(parseQuantity("1,5"), 1.5)
  assert.equal(parseQuantity("0"), null)
  assert.equal(parseQuantity("1.005"), null)
})

test("formats match the existing quote", () => {
  assert.equal(formatRands(0), "R 0,00")
  assert.equal(formatRands(123456789), "R 1 234 567,89")
  assert.equal(formatRands(-5000), "-R 50,00")
  assert.equal(formatPercent(20), "20%")
  assert.equal(formatPercent(16.666), "16,7%")
  assert.equal(formatPercent(null), "–")
  assert.equal(formatQuantity(1.5), "1,5")
  assert.equal(tierLabel(rules.markup_tiers, 0), "Under R 10 000")
  assert.equal(tierLabel(rules.markup_tiers, 1), "R 10 000 – R 50 000")
  assert.equal(tierLabel(rules.markup_tiers, 3), "R 250 000 and above")
})
