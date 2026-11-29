import assert from "node:assert/strict"
import test from "node:test"

import { summarizeCollection, summarizeMarket, type MarketRow } from "./market"

const now = Date.parse("2026-11-29T08:00:00Z")
const row = (overrides: Partial<MarketRow>): MarketRow => ({
  province: "Gauteng",
  buyer_name: "ESKOM",
  industry: "Services: Civil",
  closing_at: "2026-12-20T08:00:00Z",
  published_at: "2026-11-01T08:00:00Z",
  ...overrides,
})

test("market summary counts open and closing-this-week per province, category and buyer", () => {
  const summary = summarizeMarket(
    [
      row({ closing_at: "2026-12-01T08:00:00Z" }),
      row({ province: "Western Cape", buyer_name: "City of Cape Town", industry: "Unmapped" }),
      row({}),
    ],
    now
  )
  assert.equal(summary.total, 3)
  assert.equal(summary.closingThisWeek, 1)
  assert.deepEqual(summary.provinces[0], { name: "Gauteng", open: 2, closingThisWeek: 1 })
  assert.equal(summary.provinces.length, 10)
  assert.equal(summary.provinces.find((item) => item.name === "Limpopo")?.open, 0)
  assert.equal(summary.categories.find((item) => item.value === "services")?.open, 2)
  assert.deepEqual(summary.buyers[0], { name: "ESKOM", open: 2, closingThisWeek: 1 })
  assert.equal(summary.buyerCount, 2)
})

test("collection summary derives facts only from supplied dates", () => {
  const summary = summarizeCollection(
    [
      row({ published_at: "2026-11-25T08:00:00Z", closing_at: "2026-12-05T08:00:00Z" }),
      row({ published_at: null }),
      row({ published_at: "2026-11-09T08:00:00Z", closing_at: "2026-12-09T08:00:00Z" }),
    ],
    now
  )
  assert.equal(summary.open, 3)
  assert.equal(summary.publishedThisWeek, 1)
  assert.equal(summary.medianResponseDays, 30)
  assert.equal(summary.topCategories[0].name, "Services")
  assert.deepEqual(summarizeCollection([], now).medianResponseDays, null)
})
