import assert from "node:assert/strict"
import { test } from "node:test"
import { changeQuotes, listLabels, QUOTE_BATCH, sharedWarnings, statusChange, undoStatus, type CheckedQuote, type QuoteRow } from "./bulk"
import type { QuoteStatus, QuoteSummary } from "./types"
import { quoteIdsSchema, quoteRefsSchema } from "./validation"

const row = (id: string, status: QuoteStatus = "draft", version = 1): QuoteRow => ({ id, version, number: 100 + Number(id), revision: 1, status, total_cents: 0, workspace_bid_id: null })
const saved = (quote: QuoteRow, status: QuoteStatus) => ({ ...quote, status, version: quote.version + 1 }) as QuoteSummary
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`

test("choosing a status knows which quotes are sent, unlocked or already there", () => {
  const quotes = [row("1"), row("2", "sent"), row("3", "accepted"), row("4", "declined")]
  const ids = (list: QuoteRow[]) => list.map((quote) => quote.id)
  const sent = statusChange(quotes, "sent")
  assert.deepEqual([ids(sent.changed), ids(sent.sends), ids(sent.unlocks)], [["1", "3", "4"], ["1"], []])
  const draft = statusChange(quotes, "draft")
  assert.deepEqual([ids(draft.changed), ids(draft.sends), ids(draft.unlocks)], [["2", "3", "4"], [], ["2", "3", "4"]])
  const accepted = statusChange(quotes, "accepted")
  assert.deepEqual([ids(accepted.changed), ids(accepted.sends), ids(accepted.unlocks)], [["1", "2", "4"], [], []])
})

test("quotes are saved in batches at the version on screen, and one failure doesn't stop the rest", async () => {
  const quotes = Array.from({ length: QUOTE_BATCH + 2 }, (_, index) => row(String(index + 1), "sent", index + 3))
  const calls: { id: string; version: number }[][] = []
  const result = await changeQuotes(
    quotes,
    async (refs) => {
      calls.push(refs)
      return {
        ok: true,
        changes: refs.map(({ id }) => (id === "2" ? { id, ok: false as const, message: "Someone else just changed it." } : { id, ok: true as const, quote: saved(quotes.find((quote) => quote.id === id)!, "accepted") }))
      }
    },
    () => true
  )
  assert.deepEqual(calls.map((batch) => batch.length), [QUOTE_BATCH, 2])
  assert.deepEqual(calls[0][0], { id: "1", version: 3 })
  assert.equal(result!.done.length, QUOTE_BATCH + 1)
  assert.deepEqual([...result!.failed], ["2"])
  assert.equal(result!.message, "Someone else just changed it.")
})

test("a dropped request fails its batch only, and a quote left out of the answer counts as failed", async () => {
  const quotes = Array.from({ length: QUOTE_BATCH + 2 }, (_, index) => row(String(index + 1)))
  let call = 0
  const result = await changeQuotes(
    quotes,
    async (refs) => {
      if (call++ === 0) throw new Error("offline")
      return { ok: true, changes: [{ id: refs[0].id, ok: true, quote: null }] }
    },
    () => true
  )
  assert.deepEqual(result!.done.map(({ before }) => before.id), ["11"])
  assert.equal(result!.failed.size, QUOTE_BATCH + 1)
})

test("an account change part-way throws the result away", async () => {
  let current = true
  const result = await changeQuotes([row("1")], async () => ((current = false), { ok: true, changes: [] }), () => current)
  assert.equal(result, null)
})

test("undo puts each quote back to its own status at its new version", () => {
  const [one, two, three] = [row("1", "sent", 4), row("2", "draft", 1), row("3", "sent", 9)]
  const back = undoStatus([one, two, three].map((before) => ({ before, after: saved(before, "accepted") })))
  assert.deepEqual(
    back.map(({ status, quotes }) => [status, quotes.map(({ id, version }) => [id, version])]),
    [["sent", [["1", 5], ["3", 10]]], ["draft", [["2", 2]]]]
  )
  assert.deepEqual(undoStatus([{ before: one, after: null }]), [])
})

test("a warning several quotes share is said once", () => {
  const checked = (number: number, messages: string[]) => ({ quote: { number, revision: 1 }, readiness: { blockers: [], warnings: messages.map((message) => ({ id: message, message })) } }) as unknown as CheckedQuote
  assert.deepEqual(sharedWarnings([checked(1, ["No email"]), checked(2, ["No email", "Low"])]), [
    { message: "No email", labels: ["1", "2"] },
    { message: "Low", labels: ["2"] }
  ])
  assert.equal(listLabels(["1"]), "1")
  assert.equal(listLabels(["1", "2", "3"]), "1, 2 and 3")
  assert.equal(listLabels(["1", "2", "3", "4", "5"]), "1, 2 and 3 more")
})

test("the server takes a bounded, unique list of quotes", () => {
  const refs = (count: number) => Array.from({ length: count }, (_, index) => ({ id: uuid(index), version: 1 }))
  assert.ok(quoteRefsSchema.safeParse(refs(QUOTE_BATCH)).success)
  for (const bad of [[], refs(QUOTE_BATCH + 1), [...refs(1), ...refs(1)], [{ id: "x", version: 1 }], [{ id: uuid(1), version: 0 }], [{ id: uuid(1), version: 1, company_id: uuid(2) }], "x"])
    assert.equal(quoteRefsSchema.safeParse(bad).success, false)
  assert.deepEqual(quoteIdsSchema.parse(`${uuid(1)},${uuid(2)},${uuid(1)}`), [uuid(1), uuid(2)])
  assert.equal(quoteIdsSchema.safeParse("").success, false)
  assert.equal(quoteIdsSchema.safeParse(Array.from({ length: 51 }, (_, index) => uuid(index)).join(",")).success, false)
})
