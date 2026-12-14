import { test } from "node:test"
import assert from "node:assert/strict"
import { statusChange, statusPatch, updateBids } from "./bulk"
import { DEFAULT_BID_STATUSES, type BidStatus } from "./statuses"
import type { BidPatch, WorkspaceEntry } from "./types"

const bid = (id: string, stage: WorkspaceEntry["stage"] = "saved", version = 1, status: string | null = null) => ({ id, stage, status, version }) as WorkspaceEntry
const pricing: BidStatus = { id: "s-pricing", label: "Pricing", color: "red", group: "preparing" }
const award: BidStatus = { id: "s-award", label: "Awaiting award", color: "teal", group: "submitted" }
const statuses = [...DEFAULT_BID_STATUSES, pricing, award]
const named = (id: string) => statuses.find((status) => status.id === id)!
const to = (status: string, submittedAt: string | null = null) => (item: WorkspaceEntry) => statusPatch(item, named(status), statuses, submittedAt)

test("bulk status writes keep each version, skip bids already there and report failures", async () => {
  const calls: unknown[] = []
  const result = await updateBids([bid("a", "saved", 4), bid("b"), bid("c", "ready")], to("ready"), () => true, async (id, version, patch) => {
    calls.push({ id, version, patch })
    return id === "b" ? { ok: false, code: "conflict", message: "Changed elsewhere" } : { ok: true, bid: null }
  })
  assert.deepEqual(calls, [
    { id: "a", version: 4, patch: { stage: "ready", status: "ready" } },
    { id: "b", version: 1, patch: { stage: "ready", status: "ready" } }
  ])
  assert.deepEqual(result!.done.map((entry) => entry.before.id), ["a"])
  assert.deepEqual([...result!.failed], ["b"])
  assert.match(result!.message, /Someone else just changed it/)
})

test("recording submissions sets the date only on bids that weren't submitted", () => {
  const when = "2026-10-13T09:00:00Z"
  assert.deepEqual(to("submitted", when)(bid("a")), { stage: "submitted", status: "submitted", submitted_at: when, submission_reference: null })
  assert.equal(to("submitted", when)(bid("b", "submitted")), null)
  assert.deepEqual(to("s-award", when)(bid("b", "submitted")), { stage: "submitted", status: "s-award" })
})

test("a custom status is different from its stage's built-in one", () => {
  assert.deepEqual(to("preparing")(bid("a", "preparing", 1, "s-pricing")), { stage: "preparing", status: "preparing" })
  assert.equal(to("s-pricing")(bid("a", "preparing", 1, "s-pricing")), null)
})

test("the bar knows what a status would do before it is chosen", () => {
  const items = [bid("a"), bid("b", "submitted"), { ...bid("c"), archived_at: "2026-10-14" }, { ...bid("d"), outcome: "won" as const }]
  const ids = (list: WorkspaceEntry[]) => list.map((item) => item.id)
  const submit = statusChange(items, named("submitted"), statuses)
  assert.deepEqual([ids(submit.changed), ids(submit.submits), ids(submit.reverts)], [["a"], ["a"], []])
  const back = statusChange(items, named("s-pricing"), statuses)
  assert.deepEqual([ids(back.changed), ids(back.submits), ids(back.reverts)], [["a", "b"], [], ["b"]])
})

test("bulk updates stop on account change and discard old-account results", async () => {
  let current = true
  let calls = 0
  const result = await updateBids([bid("a"), bid("b")], to("ready"), () => current, async () => {
    calls++
    current = false
    return { ok: true, bid: null }
  })
  assert.equal(result, null)
  assert.equal(calls, 1)
})

test("transport failure does not stop remaining selected updates", async () => {
  const seen: BidPatch[] = []
  const result = await updateBids([bid("a"), bid("b")], () => ({ archive: true }), () => true, async (id, _version, patch) => {
    if (id === "a") throw new Error("offline")
    seen.push(patch)
    return { ok: true, bid: null }
  })
  assert.deepEqual(result!.done.map((entry) => entry.before.id), ["b"])
  assert.deepEqual([...result!.failed], ["a"])
  assert.deepEqual(seen, [{ archive: true }])
})
