import assert from "node:assert/strict"
import test from "node:test"
import { BidFileUploads, type FileUploadApi } from "./file-uploads"
import type { BidFile } from "./files"

const pdf = (name: string, size = 10) => ({ name, file: { size } as File })
const stored = (id: string, name: string): BidFile => ({ id, name, extension: "pdf", size_bytes: 10, created_by: null, filled_from: null, created_at: "2026-12-25T08:00:00Z" })
const settle = () => new Promise((resolve) => setTimeout(resolve, 5))

function setup(api: Partial<FileUploadApi> = {}) {
  const calls: string[] = []
  const away: [string, string | null][] = []
  const added: string[] = []
  let count = 0
  const uploads = new BidFileUploads(
    {
      request: async (file) => (calls.push(`request ${file.id}`), { ok: true, url: file.id, type: "application/pdf" }),
      put: async (url, _type, _file, onProgress) => (calls.push(`put ${url}`), onProgress(0.5), true),
      add: async (id, name) => (calls.push(`add ${id}`), { ok: true, file: stored(id, name) }),
      ...api
    },
    (name, problem) => away.push([name, problem]),
    () => `f${++count}`
  )
  return { uploads, calls, away, added, watch: () => uploads.watch({ added: (file) => added.push(file.name) }) }
}

test("files upload one at a time and leave the list once they are on the bid", async () => {
  const { uploads, calls, added, watch } = setup()
  watch()
  uploads.add([pdf("a.pdf"), pdf("b.pdf")])
  assert.deepEqual(uploads.getSnapshot().map((item) => item.name), ["a.pdf", "b.pdf"])
  await settle()
  assert.deepEqual(calls, ["request f1", "put f1", "add f1", "request f2", "put f2", "add f2"])
  assert.deepEqual(added, ["a.pdf", "b.pdf"])
  assert.deepEqual(uploads.getSnapshot(), [])
})

test("a wrong file says why, can't be tried again, and doesn't hold up the rest", async () => {
  const { uploads, added, watch } = setup()
  watch()
  uploads.add([pdf("run.exe"), pdf("a.pdf")])
  await settle()
  assert.deepEqual(added, ["a.pdf"])
  const [item] = uploads.getSnapshot()
  assert.match(item.problem!, /can’t be added/)
  assert.equal(uploads.canRetry(item.id), false)
  uploads.dismiss(item.id)
  assert.deepEqual(uploads.getSnapshot(), [])
})

test("trying again after a lost upload starts over under a new id", async () => {
  let online = false
  const { uploads, calls, added, watch } = setup({ put: async () => online })
  watch()
  uploads.add([pdf("a.pdf")])
  await settle()
  assert.equal(uploads.getSnapshot()[0].problem, "Didn’t upload. Try again.")
  assert.ok(uploads.canRetry("f1"))
  online = true
  uploads.retry("f1")
  await settle()
  assert.deepEqual(calls, ["request f1", "request f2", "add f2"])
  assert.deepEqual(added, ["a.pdf"])
})

test("when only the last step failed, trying again doesn't upload twice", async () => {
  let tries = 0
  const { uploads, calls, added, watch } = setup({
    add: async (id, name) => {
      if (!tries++) throw new Error("dropped")
      return { ok: true, file: stored(id, name) }
    }
  })
  watch()
  uploads.add([pdf("a.pdf")])
  await settle()
  uploads.retry("f1")
  await settle()
  assert.deepEqual(calls, ["request f1", "put f1"])
  assert.deepEqual(added, ["a.pdf"])
})

test("closing the bid doesn't stop an upload, and says how it ended", async () => {
  const { uploads, away, added, watch } = setup({
    request: async (file) => (file.name === "full.pdf" ? { ok: false, message: "A bid can hold 50 files." } : { ok: true, url: file.id, type: "application/pdf" })
  })
  const stop = watch()
  uploads.add([pdf("a.pdf"), pdf("full.pdf")])
  stop()
  await settle()
  assert.deepEqual(added, [])
  assert.deepEqual(away, [["a.pdf", null], ["full.pdf", "A bid can hold 50 files."]])
  // Still there when the bid is opened again.
  assert.deepEqual(uploads.getSnapshot().map((item) => item.name), ["full.pdf"])
})

test("stopping an upload drops it and moves on to the next", async () => {
  const { uploads, added, away, watch } = setup({
    put: (url, _type, _file, _progress, signal) => (url === "f1" ? new Promise((resolve) => signal.addEventListener("abort", () => resolve(false))) : Promise.resolve(true))
  })
  watch()
  uploads.add([pdf("slow.pdf"), pdf("b.pdf")])
  await settle()
  uploads.dismiss("f1")
  await settle()
  assert.deepEqual(added, ["b.pdf"])
  assert.deepEqual(away, [])
  assert.deepEqual(uploads.getSnapshot(), [])
})
