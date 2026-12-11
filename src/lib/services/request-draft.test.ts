import assert from "node:assert/strict"
import test from "node:test"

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

const values = { name: "Thandi", phone: "082 123 4567", company: "Thandi Builders", note: "" }

test("a draft comes back for the same service in the same tab", () => {
  const storage = memoryStorage()
  storeServiceDraft(storage, "csd-registration", values, 1_000)
  assert.deepEqual(readServiceDraft(storage, "csd-registration", 2_000), values)
  assert.equal(readServiceDraft(storage, "tax-compliance-pin", 2_000), null)
})

test("a draft expires after an hour and is cleared once sent", () => {
  const storage = memoryStorage()
  storeServiceDraft(storage, "csd-registration", values, 0)
  assert.equal(readServiceDraft(storage, "csd-registration", 60 * 60 * 1000 + 1), null)
  assert.equal(storage.size(), 0)
  storeServiceDraft(storage, "csd-registration", values, 0)
  clearServiceDraft(storage)
  assert.equal(readServiceDraft(storage, "csd-registration", 1), null)
})

test("broken or odd storage never throws", () => {
  const storage = memoryStorage()
  storage.setItem("openbid:service-request-draft", "{not json")
  assert.equal(readServiceDraft(storage, "csd-registration"), null)
  storage.setItem("openbid:service-request-draft", JSON.stringify({ slug: "csd-registration", values: { name: 5 }, savedAt: Date.now() }))
  assert.deepEqual(readServiceDraft(storage, "csd-registration"), { name: "", phone: "", company: "", note: "" })
  const throwing = { getItem: () => { throw new Error("blocked") }, setItem: () => { throw new Error("blocked") }, removeItem: () => { throw new Error("blocked") } }
  assert.equal(readServiceDraft(throwing, "csd-registration"), null)
  storeServiceDraft(throwing, "csd-registration", values)
  clearServiceDraft(throwing)
  assert.equal(readServiceDraft(null, "csd-registration"), null)
})
