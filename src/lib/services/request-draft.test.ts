import assert from "node:assert/strict"
import test from "node:test"

import { emptyRequestValues } from "./request"
import { clearServiceDraft, readServiceDraft, storeServiceDraft } from "./request-draft"

function memoryStorage() {
  const items = new Map<string, string>()
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
    size: () => items.size,
  }
}

const values = { ...emptyRequestValues(), name: "Thandi", company: "Thandi Builders", tender: "RFQ 12", help: ["forms"] }

test("a draft comes back for the same service in the same tab", () => {
  const storage = memoryStorage()
  storeServiceDraft(storage, "tender-drafting", values, 1_000)
  assert.deepEqual(readServiceDraft(storage, "tender-drafting", 2_000), values)
  assert.equal(readServiceDraft(storage, "another-service", 2_000), null)
})

test("a draft expires after an hour and is cleared once sent", () => {
  const storage = memoryStorage()
  storeServiceDraft(storage, "tender-drafting", values, 0)
  assert.equal(readServiceDraft(storage, "tender-drafting", 60 * 60 * 1000 + 1), null)
  assert.equal(storage.size(), 0)
  storeServiceDraft(storage, "tender-drafting", values, 0)
  clearServiceDraft(storage)
  assert.equal(readServiceDraft(storage, "tender-drafting", 1), null)
})

test("broken or odd storage never throws", () => {
  const storage = memoryStorage()
  storage.setItem("openbid:service-request-draft", "{not json")
  assert.equal(readServiceDraft(storage, "tender-drafting"), null)
  storage.setItem("openbid:service-request-draft", JSON.stringify({ slug: "tender-drafting", values: { name: 5, tender: "RFQ 12", help: [1, "forms"], checks: ["tax"] }, savedAt: Date.now() }))
  assert.deepEqual(readServiceDraft(storage, "tender-drafting"), { ...emptyRequestValues(), tender: "RFQ 12", help: ["forms"] })
  const throwing = { getItem: () => { throw new Error("blocked") }, setItem: () => { throw new Error("blocked") }, removeItem: () => { throw new Error("blocked") } }
  assert.equal(readServiceDraft(throwing, "tender-drafting"), null)
  storeServiceDraft(throwing, "tender-drafting", values)
  clearServiceDraft(throwing)
  assert.equal(readServiceDraft(null, "tender-drafting"), null)
})
