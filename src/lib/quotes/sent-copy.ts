import type { FileUploadApi } from "@/lib/workspace/file-uploads"
import { fileStamp, type BidFile } from "@/lib/workspace/files"
import { quoteLabel } from "./presentation"
import type { Quote } from "./types"

type SentQuote = Pick<Quote, "id" | "number" | "revision" | "sent_at" | "workspace_bid_id">

/** What became of one sent quote's PDF: the file on its bid, or why there is none. */
export type SentCopy = { quote: Quote; file: BidFile; problem: null } | { quote: Quote; file: null; problem: string }

/** Sent, and linked to a bid whose files can hold the copy. One just sent may already have moved on to accepted or declined. */
export const needsCopy = (quote: Pick<Quote, "status" | "sent_at" | "workspace_bid_id">, justSent = false) =>
  (quote.status === "sent" || (justSent && quote.status !== "draft")) && Boolean(quote.sent_at && quote.workspace_bid_id)

/** "Quote 110958 Rev 2 sent 25 Dec 2026 09.15.pdf": the time tells a second send from the first. */
export const sentCopyName = (quote: SentQuote) => `Quote ${quoteLabel(quote)} sent ${fileStamp(new Date(quote.sent_at!))}.pdf`

/** One send always gives the same file id, so whoever saves it again, from any tab, adds nothing. */
export async function sentCopyId(quote: SentQuote) {
  const send = [quote.workspace_bid_id, quote.id, Date.parse(quote.sent_at!)].join("/")
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(send))).slice(0, 16)
  // The version and variant that make it a valid UUID (RFC 9562, version 8).
  bytes[6] = (bytes[6] & 0x0f) | 0x80
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-")
}

const UPLOAD_MS = 60_000

/** Puts a sent quote's PDF on its bid. Never throws, and is safe to run again. */
export async function saveSentCopy(quote: Quote, render: (quote: Quote) => Promise<Blob>, api: FileUploadApi): Promise<SentCopy> {
  const failed = (problem: string): SentCopy => ({ quote, file: null, problem })
  let pdf: Blob
  try {
    pdf = await render(quote)
  } catch {
    return failed("The PDF could not be created. Check your connection and try again.")
  }
  try {
    const id = await sentCopyId(quote)
    const name = sentCopyName(quote)
    const ticket = await api.request({ id, name, size: pdf.size })
    if (ticket.ok) await api.put(ticket.url, ticket.type, new File([pdf], name, { type: ticket.type }), () => {}, AbortSignal.timeout(UPLOAD_MS))
    // Asked even when the upload was refused or its answer was lost: a copy that
    // is already stored gets its row, and one already on the bid is returned.
    const added = await api.add(id, name)
    if (added.ok) return { quote, file: added.file, problem: null }
    return failed(ticket.ok ? added.message : ticket.message)
  } catch {
    return failed("Check your connection and try again.")
  }
}
