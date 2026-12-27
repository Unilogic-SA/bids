import assert from "node:assert/strict"
import test from "node:test"
import { z } from "zod"
import type { FileUploadApi } from "@/lib/workspace/file-uploads"
import { bidFileProblem, cleanFileName, type BidFile } from "@/lib/workspace/files"
import { needsCopy, saveSentCopy, sentCopyId, sentCopyName } from "./sent-copy"
import type { Quote } from "./types"

const sent = (patch: Partial<Quote> = {}) =>
  ({ id: "q1", number: 110958, revision: 1, status: "sent", sent_at: "2026-12-25T07:15:30.123456+00:00", workspace_bid_id: "b1", ...patch }) as Quote
const render = async () => new Blob(["%PDF"], { type: "application/pdf" })

/** Files on a bid, with the answers the real server gives. */
function bid(broken: Partial<FileUploadApi> = {}) {
  const stored = new Set<string>()
  const rows = new Map<string, BidFile>()
  const works: FileUploadApi = {
    request: async ({ id }) => (stored.has(id) ? { ok: false, message: "Didn’t upload. Try again." } : { ok: true, url: id, type: "application/pdf" }),
    put: async (url) => (stored.add(url), true),
    add: async (id, name) => {
      if (!stored.has(id)) return { ok: false, message: "Didn’t upload. Try again." }
      const file = rows.get(id) ?? { id, name, extension: "pdf", size_bytes: 4, created_by: null, filled_from: null, created_at: "" }
      rows.set(id, file)
      return { ok: true, file }
    }
  }
  return { rows, stored, works, api: { ...works, ...broken } }
}

test("only a sent quote with a bid gets a copy", () => {
  assert.equal(needsCopy(sent()), true)
  assert.equal(needsCopy(sent({ workspace_bid_id: null })), false)
  assert.equal(needsCopy(sent({ status: "draft", sent_at: null })), false)
  assert.equal(needsCopy(sent({ status: "draft", sent_at: null }), true), false)
  // Marked as sent here, and accepted before the copy was made.
  assert.equal(needsCopy(sent({ status: "accepted" })), false)
  assert.equal(needsCopy(sent({ status: "accepted" }), true), true)
})

test("the name says when it was sent, in South Africa, and is one a bid takes", () => {
  assert.equal(sentCopyName(sent()), "Quote 110958 sent 25 Dec 2026 09.15.pdf")
  const name = sentCopyName(sent({ revision: 2, sent_at: "2026-12-25T22:05:00Z" }))
  assert.equal(name, "Quote 110958 Rev 2 sent 26 Dec 2026 00.05.pdf")
  assert.equal(cleanFileName(name), name)
  assert.equal(bidFileProblem({ name, size: 4 }), null)
})

test("one send has one file id; another send, quote or bid has its own", async () => {
  const id = await sentCopyId(sent())
  assert.ok(z.uuid().safeParse(id).success, id)
  assert.match(id, /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/)
  // The list and a save write the same time differently.
  assert.equal(await sentCopyId(sent({ sent_at: "2026-12-25T07:15:30.123Z", status: "accepted" })), id)
  const others = await Promise.all([sent({ sent_at: "2026-12-25T07:16:00Z" }), sent({ id: "q2" }), sent({ workspace_bid_id: "b2" })].map(sentCopyId))
  assert.equal(new Set([id, ...others]).size, 4)
})

test("the PDF lands on the bid once, and a second send of a changed quote adds another", async () => {
  const { api, rows } = bid()
  const first = await saveSentCopy(sent(), render, api)
  assert.equal(first.file?.name, "Quote 110958 sent 25 Dec 2026 09.15.pdf")
  assert.equal((await saveSentCopy(sent(), render, api)).file?.id, first.file?.id)
  assert.equal(rows.size, 1)
  await saveSentCopy(sent({ sent_at: "2026-12-25T09:40:00Z" }), render, api)
  assert.deepEqual([...rows.values()].map((file) => file.name), ["Quote 110958 sent 25 Dec 2026 09.15.pdf", "Quote 110958 sent 25 Dec 2026 11.40.pdf"])
})

test("two tabs saving the same send at once add one file", async () => {
  const { api, rows } = bid()
  const copies = await Promise.all([saveSentCopy(sent(), render, api), saveSentCopy(sent(), render, api)])
  assert.ok(copies.every((copy) => copy.file))
  assert.equal(rows.size, 1)
})

test("an upload whose answer was lost still counts", async () => {
  const { api, rows, stored } = bid({ put: async (url) => (stored.add(url), false) })
  assert.ok((await saveSentCopy(sent(), render, api)).file)
  assert.equal(rows.size, 1)
})

test("a row whose answer was lost is found by the next try, without a second file", async () => {
  const { works, rows } = bid()
  const lost: FileUploadApi = { ...works, add: async (id, name) => (await works.add(id, name), Promise.reject(new Error("dropped"))) }
  assert.equal((await saveSentCopy(sent(), render, lost)).problem, "Check your connection and try again.")
  assert.ok((await saveSentCopy(sent(), render, works)).file)
  assert.equal(rows.size, 1)
})

test("a full bid says so, and a PDF that can't be made says that; neither throws", async () => {
  const full = bid({ request: async () => ({ ok: false, message: "A bid can hold 50 files. Delete one to add another." }) })
  assert.equal((await saveSentCopy(sent(), render, full.api)).problem, "A bid can hold 50 files. Delete one to add another.")
  const { api, rows } = bid()
  const copy = await saveSentCopy(sent(), () => Promise.reject(new Error("no font")), api)
  assert.match(copy.problem!, /^The PDF could not be created/)
  assert.equal(rows.size, 0)
})
