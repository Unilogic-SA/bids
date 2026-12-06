import assert from "node:assert/strict"
import { test } from "node:test"
import { changedTenderOcids, fingerprintInput, tenderFingerprints } from "../../../supabase/functions/_shared/sync-diff"

const tender = {
  ocid: "ocds-a-1", title: "Cleaning", closing_at: "2026-12-10T10:00:00.000Z", delivery_location_confidence: 0.8,
  is_new: false, derived_status: "open", raw_tender: { b: 2, a: [1, { c: null }] },
  captured_at: "2026-12-01T10:00:00.000Z", imported_at: "2026-12-01T10:00:00.000Z",
}
const document = {
  tender_ocid: "ocds-a-1", document_url: "https://x/a.pdf", tender_no: "T1", detail_url: "/tenders/ocds-a-1",
  document_index: 1, document_title: "Spec", file_name: "a.pdf", file_extension: "pdf", document_source: "x",
  date_published: "2026-11-01T00:00:00.000Z", date_modified: null, updated_at: "2026-12-01T10:00:00.000Z",
}
const second = { ...document, document_url: "https://x/b.pdf", document_index: 2, file_name: "b.pdf" }

async function fingerprint(row: Record<string, unknown>, documents: Record<string, unknown>[]) {
  return (await tenderFingerprints([row], documents)).get(String(row.ocid))!
}

test("the fingerprint ignores per-run timestamps and key order", async () => {
  const base = await fingerprint(tender, [document, second])
  assert.match(base, /^[0-9a-f]{64}$/)
  const nextRun = {
    imported_at: "2026-12-02T10:00:00.000Z", captured_at: "2026-12-02T10:00:00.000Z",
    raw_tender: { a: [1, { c: null }], b: 2 }, is_new: false, derived_status: "open",
    delivery_location_confidence: 0.8, closing_at: "2026-12-10T10:00:00.000Z", title: "Cleaning", ocid: "ocds-a-1",
  }
  assert.equal(await fingerprint(nextRun, [{ ...second, updated_at: "x" }, { ...document, updated_at: "y" }]), base)
  // A stray sync_hash on the row never feeds back into its own fingerprint.
  assert.equal(await fingerprint({ ...tender, sync_hash: "old" }, [document, second]), base)
})

test("any catalogue or document change gives a new fingerprint", async () => {
  const base = await fingerprint(tender, [document])
  const variants = [
    await fingerprint({ ...tender, title: "Cleaning services" }, [document]),
    await fingerprint({ ...tender, closing_at: "2026-12-11T10:00:00.000Z" }, [document]),
    // Time-derived columns are part of the written row, so they count.
    await fingerprint({ ...tender, is_new: true }, [document]),
    await fingerprint({ ...tender, derived_status: "closing_today" }, [document]),
    await fingerprint({ ...tender, raw_tender: { a: [1, { c: 1 }], b: 2 } }, [document]),
    await fingerprint({ ...tender, delivery_location_confidence: null }, [document]),
    await fingerprint(tender, [{ ...document, document_title: "Spec v2" }]),
    await fingerprint(tender, [{ ...document, date_modified: "2026-11-02T00:00:00.000Z" }]),
    await fingerprint(tender, [document, second]),
    await fingerprint(tender, []),
  ]
  assert.equal(new Set([base, ...variants]).size, variants.length + 1)
})

test("undefined and missing values are the same, but not null, empty strings or zero", () => {
  assert.equal(fingerprintInput({ ocid: "a", city: undefined }, []), fingerprintInput({ ocid: "a" }, []))
  assert.notEqual(fingerprintInput({ ocid: "a", city: null }, []), fingerprintInput({ ocid: "a" }, []))
  assert.notEqual(fingerprintInput({ ocid: "a", city: "" }, []), fingerprintInput({ ocid: "a", city: null }, []))
  assert.notEqual(fingerprintInput({ ocid: "a", n: 0 }, []), fingerprintInput({ ocid: "a", n: "0" }, []))
})

test("only tenders with a missing or different stored fingerprint are written", async () => {
  const fingerprints = await tenderFingerprints(
    [tender, { ...tender, ocid: "ocds-a-2" }, { ...tender, ocid: "ocds-a-3" }, { ...tender, ocid: "ocds-a-4" }],
    [document, { ...document, tender_ocid: "ocds-a-3" }],
  )
  const stored = new Map<string, string | null>([
    ["ocds-a-1", fingerprints.get("ocds-a-1")!],
    ["ocds-a-3", fingerprints.get("ocds-a-1")!],
    ["ocds-a-4", null],
  ])
  // 1 unchanged; 2 is new; 3 differs (it has a document); 4 was written by another path.
  assert.deepEqual([...changedTenderOcids(fingerprints, stored)].sort(), ["ocds-a-2", "ocds-a-3", "ocds-a-4"])
})
