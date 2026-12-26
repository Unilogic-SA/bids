"use client"
import { toast } from "sonner"
import { posthog } from "@/lib/posthog"
import { customerQuote, renderQuotePdf } from "@/lib/quotes/pdf"
import { quoteLabel } from "@/lib/quotes/presentation"
import { needsCopy, saveSentCopy, type SentCopy } from "@/lib/quotes/sent-copy"
import type { Quote, QuoteProfile } from "@/lib/quotes/types"
import { addBidFile, removeBidFile, requestBidFileUpload } from "@/lib/workspace/file-actions"
import { holdPage, putFile, type FileUploadApi } from "@/lib/workspace/file-uploads"

type Row = Pick<Quote, "id" | "number" | "revision">

const pdfs = (count: number) => (count === 1 ? "1 PDF" : `${count} PDFs`)
const bids = (count: number) => (count === 1 ? "its bid" : "their bids")
const label = (rows: Row[]) => (rows.length === 1 ? `Quote ${quoteLabel(rows[0])}` : `${rows.length} quotes`)

/**
 * Saves the PDFs of quotes just marked as sent to their bids' files, in the
 * background. The quotes are sent whatever happens here; the toast that says so
 * also says how the copies went, and offers another try for ones that failed.
 */
export async function keepSentCopies({
  companyId,
  quotes,
  marked = quotes,
  read,
  toastId,
  undo,
  undone
}: {
  companyId: string
  /** Quotes linked to a bid that were to be marked as sent. */
  quotes: Row[]
  /** All the quotes the toast is about: the ones known to be sent, with or without a bid. */
  marked?: Row[]
  /** The quotes as they were sent, with the settings they print with. */
  read: (ids: string[]) => Promise<{ quotes: Quote[]; profile: QuoteProfile }>
  toastId: string
  undo?: () => void
  /** The quotes an undo has taken back to draft, once it is done. */
  undone?: () => Promise<Set<string>> | undefined
}): Promise<SentCopy[]> {
  // Only these are known to be sent. For the rest the change failed, or its answer was lost.
  const known = new Set(marked.map((quote) => quote.id))
  const expected = quotes.filter((quote) => known.has(quote.id))
  // Clears what an earlier try left on the same toast.
  const said = (sent: Row[], description?: string) =>
    void toast.success(`${label(sent)} marked as sent`, { id: toastId, description, action: undo && { label: "Undo", onClick: undo }, cancel: undefined, duration: undefined })
  if (marked.length) said(marked, !expected.length ? undefined : marked.length === 1 ? "Saving its PDF to the bid…" : `Saving ${pdfs(expected.length)} to ${bids(expected.length)}…`)

  const release = holdPage()
  const copies: SentCopy[] = []
  let unread = false
  try {
    const whole = await read(quotes.map((quote) => quote.id))
    const author = whole.profile.business_name || "OpenBids"
    for (const quote of whole.quotes.filter((quote) => needsCopy(quote, known.has(quote.id)))) {
      const bidId = quote.workspace_bid_id!
      const api: FileUploadApi = {
        request: (file) => requestBidFileUpload(companyId, bidId, file),
        put: putFile,
        add: (id, name) => addBidFile(companyId, bidId, id, name)
      }
      const copy = await saveSentCopy(quote, (sent) => renderQuotePdf(customerQuote(sent, whole.profile), author), api)
      if (copy.file) posthog.capture("bid_file_added", { kind: "pdf", source: "quote" })
      copies.push(copy)
    }
  } catch {
    unread = true
  } finally {
    release()
  }

  const drafts = (await undone?.()) ?? new Set<string>()
  const kept = copies.filter(({ quote }) => !drafts.has(quote.id))
  const missing: Row[] = unread ? expected.filter((quote) => !drafts.has(quote.id)) : kept.filter((copy) => copy.problem).map((copy) => copy.quote)
  if (missing.length) {
    toast.error(missing.length === 1 ? `Quote ${quoteLabel(missing[0])} is sent, but its PDF wasn’t saved to the bid` : `${pdfs(missing.length)} of sent quotes weren’t saved to their bids`, {
      id: toastId,
      description: unread ? "Check your connection and try again." : kept.findLast((copy) => copy.problem)!.problem,
      action: {
        label: "Try again",
        onClick: (event) => {
          // Keeps this toast, so it can say how the next try went.
          event.preventDefault()
          void keepSentCopies({ companyId, quotes: missing, read, toastId })
        }
      },
      cancel: { label: "Dismiss", onClick: () => {} },
      duration: Infinity
    })
  } else if (kept.length) {
    const sent = marked.length ? marked : kept.map((copy) => copy.quote)
    said(sent, sent.length === 1 ? "Its PDF is in the bid’s files." : `${pdfs(kept.length)} saved to ${bids(kept.length)}.`)
  }
  return copies
}

/** After an undo: a quote that went back to draft never reached the buyer, so its copy goes too. */
export async function withdrawSentCopies(companyId: string, copies: Promise<SentCopy[]>, undone: Promise<Set<string>>) {
  const drafts = await undone
  for (const { quote, file } of await copies) {
    if (!file || !drafts.has(quote.id)) continue
    const removed = await removeBidFile(companyId, file.id).catch(() => ({ ok: false }))
    if (!removed.ok) toast.error(`The PDF of Quote ${quoteLabel(quote)} is still in its bid’s files`, { description: "Delete it there if you don’t need it." })
  }
}
