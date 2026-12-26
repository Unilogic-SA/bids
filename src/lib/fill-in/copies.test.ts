import assert from "node:assert/strict"
import { test } from "node:test"
import { canFillIn, filledCopy, filledName, fillInHref, placeCopy } from "./copies"

const etenders = "https://www.etenders.gov.za/home/Download?blobName=1.pdf&downloadedFileName=SBD+4.pdf"

test("only PDFs from eTenders can be filled in", () => {
  assert.equal(canFillIn({ document_url: etenders, file_extension: "pdf" }), true)
  assert.equal(canFillIn({ document_url: etenders, file_extension: ".PDF " }), true)
  assert.equal(canFillIn({ document_url: etenders, file_extension: null }), true)
  assert.equal(canFillIn({ document_url: etenders, file_extension: "docx" }), false)
  assert.equal(canFillIn({ document_url: "https://example.test/home/Download?downloadedFileName=x.pdf", file_extension: "pdf" }), false)
  assert.equal(canFillIn({ document_url: "x.pdf", file_extension: "pdf" }), false)
})

test("a filled copy is named after the form", () => {
  assert.equal(filledName({ file_name: "SBD 4.PDF", document_title: "Declaration" }), "SBD 4 (filled).pdf")
  assert.equal(filledName({ file_name: null, document_title: "RFQ 123/2026" }), "RFQ 123 2026 (filled).pdf")
  assert.equal(filledName({ file_name: null, document_title: "RFQ 1.2" }), "RFQ 1.2 (filled).pdf")
  assert.equal(filledName({ file_name: " ", document_title: null }), "Form (filled).pdf")
  assert.equal(filledName({ file_name: `${"a".repeat(196)}.pdf`, document_title: null }).length, 200)
})

test("a save takes the place of the copy it was opened from, and never of someone else's", () => {
  const mine = { id: "1", name: "Signed SBD 4.pdf" }, theirs = { id: "2", name: "SBD 4 (filled).pdf" }
  assert.deepEqual(placeCopy([], "SBD 4 (filled).pdf", null), { name: "SBD 4 (filled).pdf", alone: true })
  // Opened, then deleted by a teammate: it simply comes back.
  assert.deepEqual(placeCopy([], "SBD 4 (filled).pdf", "1"), { name: "SBD 4 (filled).pdf", alone: true })
  assert.deepEqual(placeCopy([mine], "SBD 4 (filled).pdf", "1"), { name: "Signed SBD 4.pdf", alone: true })
  assert.deepEqual(placeCopy([mine, theirs], "SBD 4 (filled).pdf", "1"), { name: "Signed SBD 4.pdf", alone: true })
  assert.deepEqual(placeCopy([theirs], "SBD 4 (filled).pdf", null), { name: "SBD 4 (filled) 2.pdf", alone: false })
  assert.deepEqual(placeCopy([theirs, { id: "3", name: "SBD 4 (filled) 2.pdf" }], "SBD 4 (filled).pdf", "1"), { name: "SBD 4 (filled) 3.pdf", alone: false })
})

test("the newest copy of a form is the one to go on with", () => {
  const file = (id: string, filled_from: string | null) => ({ id, filled_from, name: `${id}.pdf`, extension: "pdf", size_bytes: 1, created_by: null, created_at: "2026-12-26T08:00:00Z" })
  const files = [file("new", "doc"), file("old", "doc"), file("other", null)]
  assert.equal(filledCopy(files, "doc")?.id, "new")
  assert.equal(filledCopy(files, "none"), null)
  assert.equal(fillInHref({ bidId: "b", documentId: "d" }), "/workspace/fill-in?bid=b&document=d")
  assert.equal(fillInHref({ bidId: "b", fileId: "f" }), "/workspace/fill-in?bid=b&file=f")
})
