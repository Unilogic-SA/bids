import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import test from "node:test"
import { BID_FILE_ACCEPT, BID_FILE_LIMIT, bidFileExtension, bidFileKind, bidFileProblem, bidFileType, cleanFileName, MAX_BID_FILE_BYTES, pastedFileName, splitFileName } from "./files"

test("the kinds, size and count match the database and the bucket", async () => {
  const sql = await readFile("supabase/migrations/20261225090000_workspace_bid_files.sql", "utf8")
  for (const extension of BID_FILE_ACCEPT.split(",")) {
    const stored = bidFileExtension(`x${extension}`)!
    assert.ok(sql.includes(`'${bidFileType(stored)}'`), extension)
    assert.notEqual(bidFileKind(stored), "File", extension)
  }
  assert.ok(sql.includes(`false, ${MAX_BID_FILE_BYTES}, array[`))
  assert.ok(sql.includes(`f.bid_id = p_bid_id) >= ${BID_FILE_LIMIT}`))
})

test("only known kinds, with something in them, up to 25 MB", () => {
  assert.equal(bidFileProblem({ name: "Pack.PDF", size: MAX_BID_FILE_BYTES }), null)
  assert.match(bidFileProblem({ name: "Pack.pdf", size: MAX_BID_FILE_BYTES + 1 })!, /25 MB/)
  assert.match(bidFileProblem({ name: "Pack.pdf", size: 0 })!, /empty/)
  for (const name of ["page.html", "run.exe", "photo.svg", "pack", ".pdf.exe"]) assert.match(bidFileProblem({ name, size: 5 })!, /can’t be added/)
  assert.equal(bidFileExtension("foto.JPEG"), "jpg")
})

test("names keep their ending and lose what a computer can't save", () => {
  assert.deepEqual(splitFileName("SBD 6.1.pdf"), ["SBD 6.1", ".pdf"])
  assert.deepEqual(splitFileName("Notes"), ["Notes", ""])
  assert.equal(cleanFileName("  a/b\\c\u0000.pdf "), "a b c.pdf")
  assert.equal(cleanFileName(" .pdf"), "")
  const long = cleanFileName(`${"a".repeat(300)}.docx`)
  assert.equal(long.length, 200)
  assert.ok(long.endsWith(".docx"))
})

test("a pasted picture is named after when it was pasted, in South African time", () => {
  assert.equal(pastedFileName("image.png", new Date("2026-12-24T22:05:00Z")), "Screenshot 25 Dec 2026 00.05.png")
  assert.equal(pastedFileName("Receipt.png"), "Receipt.png")
})
