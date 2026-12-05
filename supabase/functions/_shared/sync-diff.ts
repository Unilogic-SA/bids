// Runtime-neutral helpers that let the sync skip tenders whose catalogue row
// and documents are unchanged since the last run. Rewriting an identical row
// still costs a full row version, index updates and generated search vectors,
// and the 30-minute sync was rewriting ~2,000 tenders and ~7,000 documents each
// run (by far the largest database load on 2 December 2026).
//
// Each tender gets a fingerprint of what the sync would write for it (the
// mapped row and its documents, without per-run timestamps). The fingerprint is
// stored in tenders.sync_hash only after the tender and its documents have been
// written, so a run that fails part-way leaves the old value and the next run
// writes that tender again. Until 5 December 2026 the sync instead read every
// stored row back (select *, ~6.6 KB a row, ~50 runs a day), which was ~95% of
// the Supabase project's egress.

type Row = Record<string, unknown>

// Bump when the meaning of a written row changes without the mapped values
// changing (for example new preservation rules), to force one full rewrite.
export const SYNC_FINGERPRINT_VERSION = "1"

// Set by the sync on every run; they carry no catalogue information.
const VOLATILE_TENDER_KEYS = new Set(["captured_at", "imported_at", "updated_at", "created_at", "sync_hash"])

// The columns reconcile_tender_documents writes for an incoming document.
const DOCUMENT_KEYS = [
  "document_url", "tender_no", "detail_url", "document_index", "document_title", "file_name",
  "file_extension", "document_source", "date_published", "date_modified",
] as const

// Stable JSON: object keys sorted at every level; undefined properties are
// omitted (as JSON.stringify does) and undefined array items become null.
export function stableJson(value: unknown): string {
  if (value === undefined || value === null) return "null"
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`
  if (typeof value === "object") {
    const object = value as Row
    return `{${Object.keys(object).sort().filter(key => object[key] !== undefined)
      .map(key => `${JSON.stringify(key)}:${stableJson(object[key])}`).join(",")}}`
  }
  return JSON.stringify(value)
}

export function fingerprintInput(tender: Row, documents: Row[]): string {
  const row: Row = {}
  for (const [key, value] of Object.entries(tender)) if (!VOLATILE_TENDER_KEYS.has(key)) row[key] = value
  // Order-insensitive: the same set of documents gives the same fingerprint.
  const docs = documents.map(document => stableJson(DOCUMENT_KEYS.map(key => document[key]))).sort()
  return stableJson({ v: SYNC_FINGERPRINT_VERSION, tender: row, documents: docs })
}

async function sha256Hex(text: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("")
}

/** Fingerprint per OCID of the mapped (not yet preserved) rows and their documents. */
export async function tenderFingerprints(tenders: Row[], documents: Row[]): Promise<Map<string, string>> {
  const documentsByOcid = new Map<string, Row[]>()
  for (const document of documents) {
    const ocid = String(document.tender_ocid)
    const list = documentsByOcid.get(ocid)
    if (list) list.push(document)
    else documentsByOcid.set(ocid, [document])
  }
  const fingerprints = new Map<string, string>()
  for (const tender of tenders) {
    const ocid = String(tender.ocid)
    fingerprints.set(ocid, await sha256Hex(fingerprintInput(tender, documentsByOcid.get(ocid) || [])))
  }
  return fingerprints
}

/** OCIDs whose stored fingerprint is missing or differs. Only these need writing. */
export function changedTenderOcids(fingerprints: Map<string, string>, stored: Map<string, string | null>): Set<string> {
  const changed = new Set<string>()
  for (const [ocid, fingerprint] of fingerprints) if (stored.get(ocid) !== fingerprint) changed.add(ocid)
  return changed
}
