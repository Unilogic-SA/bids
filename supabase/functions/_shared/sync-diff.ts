// Runtime-neutral helpers that let the sync skip tenders whose catalogue row
// and documents are unchanged since the last run. Rewriting an identical row
// still costs a full row version, index updates and generated search vectors,
// and the 30-minute sync was rewriting ~2,000 tenders and ~7,000 documents each
// run (by far the largest database load on 2 December 2026).
//
// Comparisons only ever err towards "changed": a value that cannot be proven
// equal is written, exactly as before.

type Row = Record<string, unknown>

// Set by the sync on every run; they carry no catalogue information.
const VOLATILE_TENDER_KEYS = new Set(["captured_at", "imported_at", "updated_at", "created_at"])

// The columns reconcile_tender_documents writes for an incoming document.
const DOCUMENT_KEYS = [
  "tender_no", "detail_url", "document_index", "document_title", "file_name",
  "file_extension", "document_source", "date_published", "date_modified",
] as const

const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/

export function sameValue(a: unknown, b: unknown): boolean {
  if (a === undefined) a = null
  if (b === undefined) b = null
  if (a === b) return true
  if (a === null || b === null) return false
  if (typeof a === "string" && typeof b === "string") {
    if (TIMESTAMP.test(a) && TIMESTAMP.test(b)) {
      const left = Date.parse(a), right = Date.parse(b)
      return Number.isFinite(left) && left === right
    }
    return false
  }
  // Postgres numeric can come back as a string.
  if (typeof a === "number" && typeof b === "string") return b.trim() !== "" && Number(b) === a
  if (typeof a === "string" && typeof b === "number") return a.trim() !== "" && Number(a) === b
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false
    return a.every((item, index) => sameValue(item, b[index]))
  }
  if (typeof a === "object" && typeof b === "object") {
    const left = a as Row, right = b as Row
    const keys = new Set([...Object.keys(left), ...Object.keys(right)])
    for (const key of keys) if (!sameValue(left[key], right[key])) return false
    return true
  }
  return false
}

export function tenderRowChanged(next: Row, prior: Row | undefined): boolean {
  if (!prior) return true
  for (const [key, value] of Object.entries(next)) {
    if (VOLATILE_TENDER_KEYS.has(key)) continue
    if (!sameValue(value, prior[key])) return true
  }
  return false
}

export function documentsChanged(next: Row[], prior: Row[] | undefined): boolean {
  const known = new Map((prior || []).map(row => [String(row.document_url), row]))
  for (const document of next) {
    const before = known.get(String(document.document_url))
    if (!before) return true
    for (const key of DOCUMENT_KEYS) if (!sameValue(document[key], before[key])) return true
  }
  // Documents that disappeared upstream are only removed when not preserved,
  // and the caller preserves every tender it skips; nothing to write for them.
  return false
}

/**
 * OCIDs whose tender row or documents differ from what is stored. Only these
 * need to be upserted and reconciled.
 */
export function changedTenderOcids(options: {
  tenders: Row[]
  documents: Row[]
  priorTenders: Map<string, Row>
  priorDocuments: Map<string, Row[]>
}): Set<string> {
  const documentsByOcid = new Map<string, Row[]>()
  for (const document of options.documents) {
    const ocid = String(document.tender_ocid)
    const list = documentsByOcid.get(ocid)
    if (list) list.push(document)
    else documentsByOcid.set(ocid, [document])
  }
  const changed = new Set<string>()
  for (const tender of options.tenders) {
    const ocid = String(tender.ocid)
    if (tenderRowChanged(tender, options.priorTenders.get(ocid)) ||
      documentsChanged(documentsByOcid.get(ocid) || [], options.priorDocuments.get(ocid))) changed.add(ocid)
  }
  return changed
}
