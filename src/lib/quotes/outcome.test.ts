import assert from "node:assert/strict"
import { test } from "node:test"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { OutcomeQuoteNote, OutcomeQuoteOption } from "@/components/quotes/outcome-quote-option"
import { followOutcome, outcomeQuoteOffer } from "./outcome"
import type { BidQuote, QuoteResult } from "./types"

const quote = (patch: Partial<BidQuote> = {}): BidQuote => ({
  id: "11111111-1111-4111-8111-111111111111",
  number: 110958,
  revision: 1,
  status: "sent",
  issue_date: "2026-12-01",
  valid_until: "2027-01-01",
  total_cents: 1_250_000,
  version: 4,
  ...patch
})

test("only a sent quote is offered, accepted for Won and declined otherwise", () => {
  assert.equal(outcomeQuoteOffer("won", quote())?.label, "Also mark Quote 110958 as accepted")
  assert.equal(outcomeQuoteOffer("won", quote())?.status, "accepted")
  for (const outcome of ["unsuccessful", "not_bidding", "withdrawn"] as const)
    assert.equal(outcomeQuoteOffer(outcome, quote({ revision: 2 }))?.label, "Also mark Quote 110958 Rev 2 as declined")
  for (const status of ["draft", "accepted", "declined"] as const) assert.equal(outcomeQuoteOffer("won", quote({ status })), null)
  assert.equal(outcomeQuoteOffer("won", null), null, "a bid without a quote")
  assert.equal(outcomeQuoteOffer(null, quote()), null, "undoing an outcome leaves the quote alone")
})

test("the dialog shows one ticked checkbox for a sent quote, and nothing otherwise", () => {
  const render = (offer: ReturnType<typeof outcomeQuoteOffer>) =>
    renderToStaticMarkup(createElement(OutcomeQuoteOption, { offer, checked: true, onCheckedChange: () => {} }))
  const html = render(outcomeQuoteOffer("unsuccessful", quote()))
  assert.equal((html.match(/role="checkbox"/g) ?? []).length, 1)
  assert.match(html, /aria-checked="true"/)
  assert.match(html, /Also mark Quote 110958 as declined/)
  assert.equal(render(outcomeQuoteOffer("won", quote({ status: "draft" }))), "")
})

test("the dialog says so when the bid's quote isn't known yet or couldn't load", () => {
  const note = (state: "off" | "loading" | "ready" | "error") => renderToStaticMarkup(createElement(OutcomeQuoteNote, { state }))
  assert.match(note("loading"), /Checking this bid(&#x27;|')s quote/)
  assert.match(note("error"), /couldn(&#x27;|')t be checked, so it won(&#x27;|')t change/)
  assert.equal(note("ready"), "")
  assert.equal(note("off"), "")
})

test("the quote follows at its version, and a failure keeps the outcome with a toast", async () => {
  const offer = outcomeQuoteOffer("won", quote())!
  const calls: unknown[] = []
  const ok = async (id: string, version: number, status: string): Promise<QuoteResult> => {
    calls.push([id, version, status])
    return { ok: true, quote: {} as never }
  }
  assert.equal(await followOutcome(offer, ok), null)
  assert.deepEqual(calls, [["11111111-1111-4111-8111-111111111111", 4, "accepted"]])
  const message = "The bid was updated, but Quote 110958 wasn't. Open the quote to change it."
  assert.equal(await followOutcome(offer, async () => ({ ok: false, code: "conflict", message: "Someone else changed this quote." })), message)
  assert.equal(await followOutcome(offer, async () => { throw new Error("offline") }), message)
})
