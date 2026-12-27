import assert from "node:assert/strict"
import { test } from "node:test"
import { claimEmailGateIntent, EMAIL_GATE_INTENT_KEY, EMAIL_GATE_INTENT_TTL, intentNext, parseEmailGateIntent, storeEmailGateIntent } from "./email-gate-intent"

function memory() {
  const values = new Map<string, string>()
  return { values, getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => void values.set(key, value), removeItem: (key: string) => void values.delete(key) }
}

test("a stored intent is claimed once, so only one tab replays it", () => {
  const storage = memory()
  storeEmailGateIntent(storage, { kind: "save", ocid: "ocds-abc_1" }, 1000)
  assert.deepEqual(claimEmailGateIntent(storage, 2000), { kind: "save", ocid: "ocds-abc_1", at: 1000 })
  assert.equal(claimEmailGateIntent(storage, 2000), null)
  assert.equal(storage.values.has(EMAIL_GATE_INTENT_KEY), false)
})

test("stale, malformed or unsafe intents are ignored", () => {
  assert.equal(parseEmailGateIntent({ kind: "save", ocid: "ocds-1", at: 0 }, EMAIL_GATE_INTENT_TTL + 1), null)
  assert.equal(parseEmailGateIntent({ kind: "save", ocid: "../admin", at: 5 }, 10), null)
  assert.equal(parseEmailGateIntent({ kind: "delete", ocid: "ocds-1", at: 5 }, 10), null)
  assert.equal(parseEmailGateIntent({ kind: "calendar", ocid: "ocds-1", at: 5 }, 10), null)
  assert.equal(parseEmailGateIntent("save", 10), null)
  assert.deepEqual(parseEmailGateIntent({ kind: "sign-in", next: "https://evil.example", at: 5 }, 10), { kind: "sign-in", next: "/", at: 5 })
  const broken = memory()
  broken.values.set(EMAIL_GATE_INTENT_KEY, "{not json")
  assert.equal(claimEmailGateIntent(broken, 10), null)
})

test("the emailed link returns to the tender the visitor was on", () => {
  assert.equal(intentNext({ kind: "save", ocid: "ocds-9" }), "/tenders/ocds-9")
  assert.equal(intentNext({ kind: "sign-in", next: "/workspace" }), "/workspace")
})

test("saving to fill in a form keeps which form, and nothing that isn't one", () => {
  const document = "0f3a1c52-7f1e-4a53-9c39-0d1a5a3f9b10"
  assert.deepEqual(parseEmailGateIntent({ kind: "save", ocid: "ocds-1", document, at: 5 }, 10), { kind: "save", ocid: "ocds-1", document, at: 5 })
  assert.deepEqual(parseEmailGateIntent({ kind: "save", ocid: "ocds-1", document: "../../sign-out", at: 5 }, 10), { kind: "save", ocid: "ocds-1", at: 5 })
  assert.equal(intentNext({ kind: "save", ocid: "ocds-1", document }), "/tenders/ocds-1")
})

test("a service request keeps only the slug and returns to that service", () => {
  const storage = memory()
  storeEmailGateIntent(storage, { kind: "service", slug: "tender-drafting" }, 1000)
  assert.equal(storage.values.get(EMAIL_GATE_INTENT_KEY), JSON.stringify({ kind: "service", slug: "tender-drafting", at: 1000 }))
  assert.deepEqual(claimEmailGateIntent(storage, 2000), { kind: "service", slug: "tender-drafting", at: 1000 })
  assert.equal(intentNext({ kind: "service", slug: "tender-drafting" }), "/services/tender-drafting")
  assert.equal(parseEmailGateIntent({ kind: "service", slug: "not-a-service", at: 5 }, 10), null)
  assert.equal(parseEmailGateIntent({ kind: "service", slug: "../admin", at: 5 }, 10), null)
})
