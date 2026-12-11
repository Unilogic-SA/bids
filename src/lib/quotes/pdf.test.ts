import assert from "node:assert/strict"
import { test } from "node:test"
import { customerQuote } from "./pdf"
import type { Quote, QuoteLine, QuoteProfile } from "./types"

const line = (patch: Partial<QuoteLine> = {}): QuoteLine => ({
  id: crypto.randomUUID(),
  item: "Laptop",
  description: "",
  quantity: 2,
  unit_cost_cents: 1_000_000,
  unit_price_cents: 1_250_000,
  markup_percent: 25,
  pricing: "tier",
  ...patch
})

const profile = (patch: Partial<QuoteProfile> = {}): QuoteProfile => ({
  company_id: "c1",
  business_name: "Unilogic",
  registration_number: "",
  vat_number: "4123456789",
  email: "",
  phone: "",
  address: "",
  logo_data_url: null,
  next_number: 110959,
  validity_days: 30,
  vat_registered: true,
  vat_rate: 15,
  markup_tiers: [],
  tier_floor: true,
  round_to_rand: false,
  low_margin_percent: 10,
  payment_details: "",
  default_notes: "",
  ...patch
})

const quote = (patch: Partial<Quote> = {}): Quote => ({
  id: "q1",
  company_id: "c1",
  number: 110958,
  status: "draft",
  issue_date: "2026-12-11",
  valid_until: "2027-01-10",
  subject: "",
  client_name: "Health",
  client_email: "",
  client_address: "",
  notes: "",
  vat_rate: 15,
  lines: [line(), line({ item: "Mouse", quantity: 1, unit_price_cents: 25_000 })],
  cost_cents: 0,
  subtotal_cents: 0,
  vat_cents: 0,
  total_cents: 0,
  sent_at: null,
  workspace_bid_id: null,
  revision: 1,
  version: 1,
  created_at: "",
  updated_at: "",
  ...patch
})

test("a VAT quote ends with Total incl. VAT and no note", () => {
  const data = customerQuote(quote(), profile())
  assert.deepEqual(data.totals.map((total) => total.label), ["Subtotal", "VAT 15%", "Total incl. VAT"])
  assert.equal(data.vatNote, undefined)
})

test("a business that isn't VAT registered prints Total and says so under it", () => {
  const data = customerQuote(quote({ vat_rate: null }), profile({ vat_registered: false, vat_number: "" }))
  assert.deepEqual(data.totals.map((total) => total.label), ["Total"])
  assert.equal(data.vatNote, "Not registered for VAT")
})

test("a VAT-registered business with VAT off prints Total with no note", () => {
  const data = customerQuote(quote({ vat_rate: null }), profile())
  assert.deepEqual(data.totals.map((total) => total.label), ["Total"])
  assert.equal(data.vatNote, undefined)
})

test("every line is numbered from 1, in order", () => {
  const data = customerQuote(quote({ lines: [line(), line({ item: "Mouse" }), line({ item: "Bag" })] }), profile())
  assert.deepEqual(data.lines.map((row) => [row.number, row.item]), [["1", "Laptop"], ["2", "Mouse"], ["3", "Bag"]])
})

test("a VAT number saved while not registered doesn't print beside Not registered for VAT", () => {
  const unregistered = profile({ vat_registered: false })
  const plain = customerQuote(quote({ vat_rate: null }), unregistered)
  assert.equal(plain.vatNote, "Not registered for VAT")
  assert.ok(!plain.from.some((row) => row.startsWith("VAT Number")))
  // A quote that does add VAT still shows the number.
  assert.ok(customerQuote(quote(), unregistered).from.includes("VAT Number 4123456789"))
  assert.ok(customerQuote(quote({ vat_rate: null }), profile()).from.includes("VAT Number 4123456789"))
})
