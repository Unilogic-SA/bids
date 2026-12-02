import assert from "node:assert/strict"
import { test } from "node:test"
import { tidyBidSubject } from "./presentation"
import { quoteReadiness } from "./readiness"
import type { QuoteLine } from "./types"

const line = (patch: Partial<QuoteLine> = {}): QuoteLine => ({
  id: crypto.randomUUID(),
  item: "Laptop",
  description: "",
  quantity: 1,
  unit_cost_cents: 1_000_000,
  unit_price_cents: 1_250_000,
  markup_percent: 25,
  pricing: "tier",
  ...patch
})
const profile = { business_name: "Unilogic", vat_number: "4123456789", low_margin_percent: 10 }
const quote = { client_name: "Health", client_email: "a@b.test", lines: [line()], vat_rate: 15, issue_date: "2026-12-02", valid_until: "2027-01-31" }

test("a complete quote is ready", () => {
  assert.deepEqual(quoteReadiness(quote, profile, "2026-12-02"), { blockers: [], warnings: [] })
})

test("missing client, lines or item names block sending", () => {
  const empty = quoteReadiness({ ...quote, client_name: " ", lines: [] }, profile, "2026-12-02")
  assert.deepEqual(empty.blockers.map((issue) => issue.id), ["client", "lines"])
  const unnamed = quoteReadiness({ ...quote, lines: [line(), line({ item: "" }), line({ item: "" })] }, profile, "2026-12-02")
  assert.deepEqual(unnamed.blockers.map((issue) => issue.message), ["Name every line: 2 lines have no item."])
})

test("VAT without a VAT number, low margins, free lines, no email and expiry warn", () => {
  const result = quoteReadiness(
    { ...quote, client_email: "", valid_until: "2026-12-01", issue_date: "2026-11-01", lines: [line({ unit_price_cents: 1_050_000 }), line({ unit_cost_cents: 0 })] },
    { ...profile, vat_number: "" },
    "2026-12-02"
  )
  assert.deepEqual(result.blockers, [])
  assert.deepEqual(result.warnings.map((issue) => issue.id), ["vat-number", "margin", "cost", "email", "expired"])
  assert.equal(quoteReadiness({ ...quote, vat_rate: null }, { ...profile, vat_number: "" }, "2026-12-02").warnings.length, 0)
})

test("bid subjects keep the reference and read the description in sentence case", () => {
  assert.equal(tidyBidSubject("RFQ/522/2026 – SUPPLY OF 365 MICROSOFT LICENCES"), "RFQ/522/2026 – Supply of 365 microsoft licences")
  assert.equal(tidyBidSubject("RFQ 9/2026"), "RFQ 9/2026")
  assert.equal(tidyBidSubject("Bid 4 – Supply of laptops"), "Bid 4 – Supply of laptops")
})
