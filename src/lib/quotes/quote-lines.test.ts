import assert from "node:assert/strict"
import { test } from "node:test"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { LineEditorBody, QuoteLines } from "@/components/quotes/quote-lines"
import { Drawer } from "@/components/ui/drawer"
import { DEFAULT_PRICING_RULES } from "./pricing"
import { lineRowSummary } from "./presentation"
import type { QuoteLine } from "./types"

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

test("a phone row reads the item, quantity × price, the amount and the margin flag", () => {
  assert.deepEqual(lineRowSummary(line(), 10), { name: "Laptop", unnamed: false, detail: "2 × R 12 500,00", amount: "R 25 000,00", low: false })
  const unnamed = lineRowSummary(line({ item: " ", unit_price_cents: 1_050_000 }), 10)
  assert.equal(unnamed.name, "Unnamed item")
  assert.equal(unnamed.unnamed, true)
  assert.equal(unnamed.low, true)
})

test("on a narrow card each line renders as one tappable row; the full grid shows from 50rem of card width", () => {
  const html = renderToStaticMarkup(
    createElement(QuoteLines, {
      lines: [line(), line({ item: "Mouse", quantity: 1, unit_price_cents: 25_000 })],
      rules: DEFAULT_PRICING_RULES,
      lowMarginPercent: 10,
      onChange: () => {}
    })
  )
  const phone = html.slice(0, html.indexOf("<fieldset"))
  assert.match(phone, /class="rounded-lg border @min-\[50rem\]\/lines:hidden"/)
  assert.equal((phone.match(/<button/g) ?? []).length, 2)
  assert.match(phone, /aria-label="Line 1: Laptop, R 25 000,00\. Edit line"/)
  assert.match(phone, /2 × R 12 500,00/)
  assert.ok(!phone.includes("<input"), "no inputs in the phone rows")
  assert.match(html, /<fieldset class="[^"]*hidden @min-\[50rem\]\/lines:block"/)
  assert.match(html, /class="[^"]*@container\/lines/)
})

test("the drawer holds that line's values in one column, with its actions", () => {
  const props = { index: 0, count: 2, rules: DEFAULT_PRICING_RULES, lowMarginPercent: 10, update: () => {}, onMove: () => {}, onDuplicate: () => {}, onDelete: () => {} }
  const inDrawer = (body: ReturnType<typeof createElement>) => renderToStaticMarkup(createElement(Drawer, { open: true }, body))
  const html = inDrawer(createElement(LineEditorBody, { surface: "drawer", ...props, line: line({ item: "Mouse" }), readOnly: false }))
  assert.match(html, /value="Mouse"/)
  assert.match(html, /value="12 500,00"|value="12500,00"/)
  assert.match(html, /<fieldset class="[^"]*flex-col[^"]*"/, "a flex column, so the item's col-span-2 can't open a second column")
  for (const action of ["Move up", "Move down", "Duplicate line", "Delete line"]) assert.ok(html.includes(action), action)
  const locked = inDrawer(createElement(LineEditorBody, { surface: "drawer", ...props, line: line(), readOnly: true }))
  assert.match(locked, /<fieldset disabled=""/)
  assert.ok(!locked.includes("Delete line"))
})
