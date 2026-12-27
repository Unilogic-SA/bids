import { extensionOf, FILE_TYPES, fileSizeText } from "@/lib/services/files"

/**
 * Files on a bid. The limits match the "bid-files" bucket and bid_file_room
 * (supabase/migrations/20261225090000_workspace_bid_files.sql).
 */
export const BID_FILES_BUCKET = "bid-files"
export const MAX_BID_FILE_BYTES = 25 * 1024 * 1024
export const BID_FILE_LIMIT = 50
export const BID_FILE_NAME_LIMIT = 200

/** One file on a bid, as stored in public.workspace_bid_files. */
export type BidFile = {
  id: string
  name: string
  extension: string
  size_bytes: number
  created_by: string | null
  created_at: string
  /** A filled-in form: the tender document it was made from. See docs/fill-in.md. */
  filled_from: string | null
}
export const BID_FILE_COLUMNS = "id,name,extension,size_bytes,created_by,created_at,filled_from"

const TYPES: Record<string, string> = {
  ...FILE_TYPES,
  // Browsers show plain text in the page but download a CSV.
  csv: "text/plain",
  zip: "application/zip",
  // Saved emails, which are often the only proof that a bid was sent.
  eml: "message/rfc822",
  msg: "application/vnd.ms-outlook"
}
/** For the file picker. */
export const BID_FILE_ACCEPT = Object.keys(TYPES).map((extension) => `.${extension}`).join(",")
const TYPES_TEXT = "PDF, Word, Excel, photos, text, zip or saved emails"

const KINDS: Record<string, string> = {
  pdf: "PDF", jpg: "Photo", png: "Image", webp: "Image", txt: "Text", csv: "CSV",
  doc: "Word", docx: "Word", xls: "Excel", xlsx: "Excel", zip: "Zip", eml: "Email", msg: "Email"
}
export const bidFileKind = (extension: string) => KINDS[extension] ?? "File"

/** The extension a file is stored under, or null when bids don't take that kind. */
export function bidFileExtension(name: string) {
  const extension = extensionOf(name)
  if (!TYPES[extension]) return null
  return extension === "jpeg" ? "jpg" : extension
}
/** The type follows the extension, so what is stored and how it opens always agree. */
export const bidFileType = (extension: string) => TYPES[extension] ?? "application/octet-stream"

/** Why a file can't be added, or null when it can. */
export function bidFileProblem(file: { name: string; size: number }) {
  if (!bidFileExtension(file.name)) return `This kind of file can’t be added. Use ${TYPES_TEXT}.`
  if (file.size > MAX_BID_FILE_BYTES) return `This file is ${fileSizeText(file.size)}. The most is 25 MB.`
  if (file.size === 0) return "This file is empty."
  return null
}

/** Where a file is stored: the workspace, then the bid, under the file's own id. */
export const bidFilePath = (companyId: string, bidId: string, id: string, extension: string) => `${companyId}/${bidId}/${id}.${extension}`

/** "SBD 4.pdf" as ["SBD 4", ".pdf"], so a rename can leave the ending alone. */
export function splitFileName(name: string): [string, string] {
  const ending = name.match(/\.[a-z0-9]{2,5}$/i)?.[0] ?? ""
  return [name.slice(0, name.length - ending.length), ending]
}
/** A name that is safe to save a download under, at most 200 characters, with its ending kept. Empty when nothing is left. */
export function cleanFileName(name: string) {
  const [base, ending] = splitFileName(name.replace(/[\u0000-\u001f\u007f/\\]+/g, " ").trim())
  const kept = base.trim().slice(0, BID_FILE_NAME_LIMIT - ending.length).trim()
  return kept ? kept + ending : ""
}

const stamp = new Intl.DateTimeFormat("en-ZA", { timeZone: "Africa/Johannesburg", day: "numeric", month: "short", year: "numeric" })
const clock = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Johannesburg", hour: "2-digit", minute: "2-digit" })
/** "25 Dec 2026 09.15" in South Africa, for a file name. */
export const fileStamp = (time: Date) => `${stamp.format(time)} ${clock.format(time).replace(":", ".")}`
/** A pasted picture always arrives as "image.png". Its day and time say more. */
export function pastedFileName(name: string, now = new Date()) {
  return /^image\.(png|jpe?g|webp)$/i.test(name) ? `Screenshot ${fileStamp(now)}${splitFileName(name)[1]}` : name
}
