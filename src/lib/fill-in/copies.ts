import { BID_FILE_NAME_LIMIT, cleanFileName, splitFileName, type BidFile } from "@/lib/workspace/files"

/** A tender document, as far as filling it in goes. */
export type FillInDocument = { id: string; document_title: string | null; document_url: string; file_name: string | null; file_extension: string | null }

/** Opens a tender's form from its bid, or a copy that is already on the bid. */
export const fillInHref = (from: { bidId: string; documentId: string } | { bidId: string; fileId: string }) =>
  `/workspace/fill-in?${new URLSearchParams("fileId" in from ? { bid: from.bidId, file: from.fileId } : { bid: from.bidId, document: from.documentId })}`

/** Only PDFs can be filled in, and only the ones our own preview can fetch. */
export function canFillIn(document: Pick<FillInDocument, "document_url" | "file_extension">) {
  try {
    const url = new URL(document.document_url)
    const extension = (document.file_extension || url.searchParams.get("downloadedFileName") || url.pathname).toLowerCase().trim()
    return /(^|\.)pdf$/.test(extension) && /^(www\.)?etenders\.gov\.za$/i.test(url.hostname) && url.pathname.toLowerCase() === "/home/download"
  } catch {
    return false
  }
}

const suffixed = (base: string, suffix: string) => `${base.slice(0, BID_FILE_NAME_LIMIT - suffix.length - 4).trim()}${suffix}.pdf`

/** "SBD 4.pdf" is filled in as "SBD 4 (filled).pdf". */
export function filledName(document: Pick<FillInDocument, "document_title" | "file_name">) {
  const name = cleanFileName(document.file_name || "") || cleanFileName(document.document_title || "")
  const [base, ending] = splitFileName(name)
  return suffixed((ending.toLowerCase() === ".pdf" ? base : name) || "Form", " (filled)")
}

/** The newest filled-in copy of a document. Files come newest first. */
export const filledCopy = (files: BidFile[], documentId: string) => files.find((file) => file.filled_from === documentId) ?? null

/**
 * Where a copy goes among those of the same form already on the bid. It takes
 * the place (and the name) of the one it was opened from. When that one is gone
 * and another is there, someone else saved in between: both stay, named apart.
 */
export function placeCopy(there: { id: string; name: string }[], name: string, replaces: string | null) {
  const opened = there.find((file) => file.id === replaces)
  if (opened) return { name: opened.name, alone: true }
  if (!there.length) return { name, alone: true }
  const [base] = splitFileName(name)
  const taken = new Set(there.map((file) => file.name.toLowerCase()))
  for (let count = 2; ; count++) {
    const next = suffixed(base, ` ${count}`)
    if (!taken.has(next.toLowerCase())) return { name: next, alone: false }
  }
}
