import assert from "node:assert/strict"
import { test } from "node:test"
import type { BidFile } from "@/lib/workspace/files"
import { saveFilledCopy, type FilledCopyApi } from "./save"

const bytes = new Uint8Array([37, 80, 68, 70])
const file: BidFile = { id: "id", name: "SBD 4 (filled).pdf", extension: "pdf", size_bytes: 4, created_by: null, created_at: "2026-12-26T08:00:00Z", filled_from: "doc" }
function api(over: Partial<FilledCopyApi> = {}) {
  const calls: string[] = []
  const base: FilledCopyApi = {
    request: async ({ id, size }) => (calls.push(`request ${id} ${size}`), { ok: true, url: "https://storage.test", type: "application/pdf" }),
    put: async (_url, _type, sent) => (calls.push(`put ${sent.size}`), true),
    add: async (id) => (calls.push(`add ${id}`), { ok: true, file, alone: true, moved: true }),
  }
  return { calls, api: { ...base, ...over } }
}

test("a copy is asked for, sent and added, in that order", async () => {
  const { calls, api: ok } = api()
  assert.deepEqual(await saveFilledCopy(bytes, file.name, ok, "id"), { ok: true, file, alone: true, moved: true })
  assert.deepEqual(calls, ["request id 4", "put 4", "add id"])
})

test("nothing is added when the bid is full or the upload didn't arrive", async () => {
  const full = api({ request: async () => ({ ok: false, message: "A bid can hold 50 files." }) })
  assert.deepEqual(await saveFilledCopy(bytes, file.name, full.api, "id"), { ok: false, message: "A bid can hold 50 files." })
  const lost = api({ put: async () => false })
  assert.equal((await saveFilledCopy(bytes, file.name, lost.api, "id")).ok, false)
  assert.deepEqual([...full.calls, ...lost.calls], ["request id 4"])
})

test("a lost answer is asked for again with the same id", async () => {
  let tries = 0
  const once = api({ add: async () => { if (!tries++) throw new Error("network"); return { ok: true, file, alone: true, moved: false } } })
  assert.equal((await saveFilledCopy(bytes, file.name, once.api, "id")).ok, true)
  assert.equal(tries, 2)
  const never = api({ add: async () => { throw new Error("network") } })
  assert.equal((await saveFilledCopy(bytes, file.name, never.api, "id")).ok, false)
})
