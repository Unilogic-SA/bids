import assert from "node:assert/strict"
import { test } from "node:test"
import { bidSubject, tidyBidSubject } from "./presentation"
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
const profile = { business_name: "Unilogic", vat_number: "4123456789", vat_registered: true, low_margin_percent: 10 }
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
  assert.equal(quoteReadiness({ ...quote, vat_rate: null }, { ...profile, vat_number: "", vat_registered: false }, "2026-12-02").warnings.length, 0)
})

test("VAT turned off for a VAT-registered business warns, and never blocks", () => {
  const result = quoteReadiness({ ...quote, vat_rate: null }, profile, "2026-12-02")
  assert.deepEqual(result.blockers, [])
  assert.deepEqual(result.warnings, [{ id: "vat-off", message: "VAT is off on this quote, but your business is VAT registered." }])
  assert.deepEqual(quoteReadiness({ ...quote, vat_rate: null }, { ...profile, vat_registered: false }, "2026-12-02").warnings, [])
})

test("an incomplete client email warns, and never blocks", () => {
  for (const email of ["tenders@buyer", "tenders.buyer.gov.za", "tenders@", "@buyer.gov.za", "ten ders@buyer.gov.za", "tenders@buyer."]) {
    const result = quoteReadiness({ ...quote, client_email: email }, profile, "2026-12-02")
    assert.deepEqual(result.blockers, [], email)
    assert.deepEqual(result.warnings.map((issue) => issue.id), ["email-format"], email)
  }
  for (const email of ["tenders@buyer.gov.za", " a@b.test ", "first.last+bids@sub.example.co.za"])
    assert.deepEqual(quoteReadiness({ ...quote, client_email: email }, profile, "2026-12-02").warnings, [], email)
  assert.deepEqual(quoteReadiness({ ...quote, client_email: "" }, profile, "2026-12-02").warnings.map((issue) => issue.id), ["email"])
})

test("bid subjects keep the reference and read the description in sentence case", () => {
  assert.equal(tidyBidSubject("RFQ/522/2026 – SUPPLY OF 365 MICROSOFT LICENCES"), "RFQ/522/2026 – Supply of 365 microsoft licences")
  assert.equal(tidyBidSubject("RFQ 9/2026"), "RFQ 9/2026")
  assert.equal(tidyBidSubject("Bid 4 – Supply of laptops"), "Bid 4 – Supply of laptops")
})

test("a bid links its tender number into the subject, as starting a quote from it does", () => {
  assert.equal(bidSubject({ tender_no: "RFQ/522/2026", title: "SUPPLY OF 365  MICROSOFT LICENCES" }), "RFQ/522/2026 – Supply of 365 microsoft licences")
  // eTenders snapshots often hold only the reference as the title.
  assert.equal(bidSubject({ tender_no: "RFQ 9/2026", title: "rfq 9/2026" }), "RFQ 9/2026")
  assert.equal(bidSubject({ tender_no: null, title: "Supply of laptops" }), "Supply of laptops")
  assert.equal(bidSubject({ tender_no: null, title: "Saved tender" }), "")
})

test("a quote for a bid warns when it is dated after closing or lapses before it", () => {
  const ids = (q: Partial<typeof quote>, closing: string | null) => quoteReadiness({ ...quote, ...q }, profile, "2026-12-02", closing).warnings.map((issue) => issue.id)
  // Closes 22:30 UTC on 9 Dec, which is 10 Dec in South Africa.
  const closing = "2026-12-09T22:30:00Z"
  assert.deepEqual(ids({ issue_date: "2026-12-02", valid_until: "2027-01-31" }, closing), [])
  assert.deepEqual(ids({ issue_date: "2026-12-11", valid_until: "2027-01-31" }, closing), ["after-closing"])
  assert.equal(
    quoteReadiness({ ...quote, issue_date: "2026-12-11" }, profile, "2026-12-02", closing).warnings[0].message,
    "This quote is dated after the bid closed on 10 Dec 2026."
  )
  assert.deepEqual(ids({ issue_date: "2026-12-10", valid_until: "2026-12-09" }, closing), ["valid-before-closing"])
  assert.deepEqual(ids({ issue_date: "2026-12-02", valid_until: "2026-12-10" }, closing), [])
  // No bid, or a bid with no closing date: neither warning.
  assert.deepEqual(ids({ issue_date: "2026-12-11", valid_until: "2026-12-11" }, null), [])
  assert.deepEqual(quoteReadiness({ ...quote, valid_until: "2026-12-03" }, profile, "2026-12-02", closing).blockers, [])
})
