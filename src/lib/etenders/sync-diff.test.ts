import assert from "node:assert/strict"
import { test } from "node:test"
import { changedTenderOcids, sameValue, tenderRowChanged } from "../../../supabase/functions/_shared/sync-diff"

const stored = {
  ocid: "ocds-a-1", title: "Cleaning", closing_at: "2026-12-10T10:00:00+00:00", delivery_location_confidence: "0.8",
  is_new: false, raw_tender: { b: 2, a: [1, { c: null }] }, captured_at: "2026-12-01T10:00:00+00:00",
  imported_at: "2026-12-01T10:00:00+00:00", search_vector_v3: "'clean':1",
}
const incoming = {
  ocid: "ocds-a-1", title: "Cleaning", closing_at: "2026-12-10T10:00:00.000Z", delivery_location_confidence: 0.8,
  is_new: false, raw_tender: { a: [1, { c: null }], b: 2 }, captured_at: "2026-12-02T10:00:00.000Z",
  imported_at: "2026-12-02T10:00:00.000Z",
}
const document = {
  tender_ocid: "ocds-a-1", document_url: "https://x/a.pdf", tender_no: "T1", detail_url: "/tenders/ocds-a-1",
  document_index: 1, document_title: "Spec", file_name: "a.pdf", file_extension: "pdf", document_source: "x",
  date_published: "2026-11-01T00:00:00.000Z", date_modified: null, updated_at: "2026-12-02T10:00:00.000Z",
}

test("equal values across Postgres and JavaScript formats", () => {
  assert.ok(sameValue("2026-12-10T10:00:00+00:00", "2026-12-10T10:00:00.000Z"))
  assert.ok(sameValue(0.8, "0.8"))
  assert.ok(sameValue(undefined, null))
  assert.ok(sameValue({ a: 1, b: [2] }, { b: [2], a: 1 }))
  assert.ok(!sameValue("2026-12-10T10:00:00Z", "2026-12-10T10:00:01Z"))
  assert.ok(sameValue("0", 0))
  assert.ok(!sameValue("", 0))
  assert.ok(!sameValue([1, 2], [2, 1]))
  assert.ok(!sameValue({ a: 1 }, { a: 1, b: 2 }))
  assert.ok(!sameValue("abc", "abd"))
})

test("a tender is unchanged when only sync timestamps differ", () => {
  assert.equal(tenderRowChanged(incoming, stored), false)
  assert.equal(tenderRowChanged({ ...incoming, title: "Cleaning services" }, stored), true)
  assert.equal(tenderRowChanged({ ...incoming, closing_at: "2026-12-11T10:00:00.000Z" }, stored), true)
  assert.equal(tenderRowChanged({ ...incoming, is_new: true }, stored), true)
  assert.equal(tenderRowChanged({ ...incoming, raw_tender: { a: [1, { c: 1 }], b: 2 } }, stored), true)
  assert.equal(tenderRowChanged(incoming, undefined), true)
})

test("only new or changed tenders and documents are written", () => {
  const priorDocument = { ...document, date_published: "2026-11-01T00:00:00+00:00" }
  delete (priorDocument as Partial<typeof document>).updated_at
  const base = {
    tenders: [incoming, { ...incoming, ocid: "ocds-a-2" }, { ...incoming, ocid: "ocds-a-3" }, { ...incoming, ocid: "ocds-a-4" }],
    documents: [
      document,
      { ...document, tender_ocid: "ocds-a-2" },
      { ...document, tender_ocid: "ocds-a-3", document_title: "Spec v2" },
      { ...document, tender_ocid: "ocds-a-4", document_url: "https://x/new.pdf" },
    ],
    priorTenders: new Map([["ocds-a-1", stored], ["ocds-a-3", { ...stored, ocid: "ocds-a-3" }], ["ocds-a-4", { ...stored, ocid: "ocds-a-4" }]]),
    priorDocuments: new Map([
      ["ocds-a-1", [priorDocument]],
      ["ocds-a-3", [{ ...priorDocument, tender_ocid: "ocds-a-3" }]],
      ["ocds-a-4", [{ ...priorDocument, tender_ocid: "ocds-a-4" }]],
    ]),
  }
  // 1 unchanged; 2 is new; 3 has a renamed document; 4 has a new document.
  assert.deepEqual([...changedTenderOcids(base)].sort(), ["ocds-a-2", "ocds-a-3", "ocds-a-4"])
})
