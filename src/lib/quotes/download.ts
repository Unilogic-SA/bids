import { customerQuote, renderQuotePdf } from "./pdf"
import { formatQuoteDate, quoteFileName, todayInSouthAfrica } from "./presentation"
import type { Quote, QuoteProfile } from "./types"

/** Hands a file made in the browser to the person. */
export function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** One quote as its PDF; several as a zip of their PDFs, since browsers block a run of downloads. */
export async function downloadQuotes(quotes: Quote[], profile: QuoteProfile, onProgress: (made: number) => void) {
  const author = profile.business_name || "OpenBids"
  if (quotes.length === 1) return saveFile(await renderQuotePdf(customerQuote(quotes[0], profile), author), quoteFileName(quotes[0]))
  const files: Record<string, Uint8Array> = {}
  for (const [index, quote] of quotes.entries()) {
    onProgress(index)
    files[quoteFileName(quote)] = new Uint8Array(await (await renderQuotePdf(customerQuote(quote, profile), author)).arrayBuffer())
  }
  saveFile(await zipFiles(files), `Quotes ${formatQuoteDate(todayInSouthAfrica())}.zip`)
}

async function zipFiles(files: Record<string, Uint8Array>): Promise<Blob> {
  // Only the browser makes zips; the check keeps the library out of the Worker.
  if (typeof window === "undefined") throw new Error("Zips are made in the browser")
  const { zipSync } = await import("fflate")
  // PDFs are compressed already, so they are only stored.
  return new Blob([zipSync(files, { level: 0 })], { type: "application/zip" })
}
