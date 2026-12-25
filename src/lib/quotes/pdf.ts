import { formatPercent, formatQuantity, formatRands, lineAmount, quoteTotals } from "./pricing"
import { formatQuoteDate, quoteLabel } from "./presentation"
import type { Quote, QuoteProfile } from "./types"

/**
 * Everything the customer sees, and nothing else. The PDF is drawn only from
 * this shape, so supplier cost, markup and margin cannot reach it.
 */
export type CustomerQuote = {
  /** "110958", or "110958 Rev 2". */
  number: string
  issueDate: string
  validUntil: string
  /** Printed under the quote number; from a bid, it leads with the tender number. */
  subject: string
  to: string[]
  from: string[]
  logo: string | null
  lines: Array<{ number: string; item: string; description: string; quantity: string; price: string; amount: string }>
  totals: Array<{ label: string; value: string }>
  /** A muted line under the totals, such as "Not registered for VAT". */
  vatNote?: string
  notes: string
  paymentDetails: string
}

const lines = (value: string) =>
  value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)

export function customerQuote(quote: Quote, profile: QuoteProfile): CustomerQuote {
  const totals = quoteTotals(quote.lines, quote.vat_rate)
  return {
    number: quoteLabel(quote),
    issueDate: formatQuoteDate(quote.issue_date),
    validUntil: formatQuoteDate(quote.valid_until),
    subject: quote.subject.trim(),
    to: [quote.client_name.trim(), quote.client_email.trim(), ...lines(quote.client_address)].filter(Boolean),
    from: [
      profile.business_name.trim(),
      profile.registration_number.trim() ? `Registration Number ${profile.registration_number.trim()}` : "",
      // A number saved while unregistered isn't printed on a no-VAT quote: it
      // would sit beside "Not registered for VAT".
      profile.vat_number.trim() && (profile.vat_registered || quote.vat_rate !== null) ? `VAT Number ${profile.vat_number.trim()}` : "",
      profile.email.trim(),
      profile.phone.trim(),
      ...lines(profile.address)
    ].filter(Boolean),
    logo: profile.logo_data_url,
    lines: quote.lines.map((line, index) => ({
      number: String(index + 1),
      item: line.item.trim(),
      description: line.description.trim(),
      quantity: formatQuantity(line.quantity),
      price: formatRands(line.unit_price_cents),
      amount: formatRands(lineAmount(line.quantity, line.unit_price_cents))
    })),
    totals:
      quote.vat_rate === null
        ? [{ label: "Total", value: formatRands(totals.totalCents) }]
        : [
            { label: "Subtotal", value: formatRands(totals.subtotalCents) },
            { label: `VAT ${formatPercent(quote.vat_rate)}`, value: formatRands(totals.vatCents) },
            { label: "Total incl. VAT", value: formatRands(totals.totalCents) }
          ],
    // A VAT-registered business that turned VAT off gets a readiness warning
    // instead; printing "not registered" for it would be untrue.
    ...(quote.vat_rate === null && !profile.vat_registered ? { vatNote: "Not registered for VAT" } : {}),
    notes: quote.notes.trim(),
    paymentDetails: profile.payment_details.trim()
  }
}

// Layout in points on A4, measured from the existing quote (110957).
const PAGE_W = 595.28
const PAGE_H = 841.89
const LEFT = 54
const RIGHT = PAGE_W - 54
const COL_FROM = 296
const COL_QTY_CENTER = 314
const COL_PRICE_RIGHT = 446
/** Line numbers sit in a narrow column; the item column starts after it. */
const NUMBER_WIDTH = 18
const COL_ITEM = LEFT + NUMBER_WIDTH
const ITEM_WIDTH = 236 - NUMBER_WIDTH
const DETAIL_WIDTH = 180
const BOTTOM = PAGE_H - 64
const INK: [number, number, number] = [38, 38, 38]
const MUTED: [number, number, number] = [138, 138, 138]
const RULE: [number, number, number] = [222, 222, 222]

const fontCache = new Map<string, Promise<string>>()
function loadFont(weight: 400 | 600) {
  const url = `/fonts/quote/public-sans-${weight}.ttf`
  if (!fontCache.has(url))
    fontCache.set(
      url,
      fetch(url).then(async (response) => {
        if (!response.ok) throw new Error("Font unavailable")
        const bytes = new Uint8Array(await response.arrayBuffer())
        let binary = ""
        for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
        return btoa(binary)
      }).catch((error) => {
        // Not kept, so trying again fetches it again.
        fontCache.delete(url)
        throw error
      })
    )
  return fontCache.get(url) as Promise<string>
}

function imageSize(dataUrl: string) {
  return new Promise<{ width: number; height: number }>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight })
    image.onerror = () => reject(new Error("Logo unavailable"))
    image.src = dataUrl
  })
}

export async function renderQuotePdf(data: CustomerQuote, author: string): Promise<Blob> {
  // Only the browser makes PDFs; the check keeps the library out of the Worker.
  if (typeof window !== "undefined") return writeQuotePdf(await import("jspdf"), data, author)
  throw new Error("PDFs are made in the browser")
}

async function writeQuotePdf({ jsPDF }: typeof import("jspdf"), data: CustomerQuote, author: string): Promise<Blob> {
  const [regular, semibold] = await Promise.all([loadFont(400), loadFont(600)])
  const doc = new jsPDF({ unit: "pt", format: "a4", compress: true })
  doc.addFileToVFS("PublicSans-Regular.ttf", regular)
  doc.addFont("PublicSans-Regular.ttf", "PublicSans", "normal")
  doc.addFileToVFS("PublicSans-SemiBold.ttf", semibold)
  doc.addFont("PublicSans-SemiBold.ttf", "PublicSans", "bold")
  doc.setProperties({ title: `Quote ${data.number}`, author, creator: "OpenBids" })

  const text = (value: string | string[], x: number, y: number, options: { size?: number; bold?: boolean; color?: [number, number, number]; align?: "left" | "right" | "center" } = {}) => {
    doc.setFont("PublicSans", options.bold ? "bold" : "normal")
    doc.setFontSize(options.size ?? 8.5)
    doc.setTextColor(...(options.color ?? INK))
    doc.text(value, x, y, { align: options.align ?? "left", baseline: "alphabetic" })
  }
  const rule = (y: number) => {
    doc.setDrawColor(...RULE)
    doc.setLineWidth(0.6)
    doc.line(LEFT, y, RIGHT, y)
  }
  const wrap = (value: string, width: number, size: number, bold = false) => {
    doc.setFont("PublicSans", bold ? "bold" : "normal")
    doc.setFontSize(size)
    return doc.splitTextToSize(value, width) as string[]
  }

  // Header: title, number, subject, dates; logo top right. The subject sits
  // under the number because it carries the buyer's tender reference.
  text("Quote", LEFT, 64, { size: 17, bold: true })
  text(`Quote Number ${data.number}`, LEFT, 97, { size: 8.5 })
  // Each label sits 29pt under the value above it, and its value 14pt under it.
  let label = 127
  const field = (name: string, value: string[]) => {
    text(name, LEFT, label, { size: 7.5, color: MUTED })
    let line = label + 14
    for (const part of value) {
      text(part, LEFT, line, { size: 8.5 })
      line += 11.5
    }
    label = line - 11.5 + 29
  }
  if (data.subject) field("Subject", data.subject.split(/\r?\n/).flatMap((part) => wrap(part || " ", 330, 8.5)))
  field("Date", [data.issueDate])
  if (data.validUntil) field("Valid Until", [data.validUntil])
  if (data.logo) {
    try {
      const size = await imageSize(data.logo)
      const box = 110
      const scale = Math.min(box / size.width, box / size.height)
      const width = size.width * scale
      const height = size.height * scale
      const format = data.logo.startsWith("data:image/png") ? "PNG" : "JPEG"
      doc.addImage(data.logo, format, RIGHT - box + (box - width) / 2, 50 + (box - height) / 2, width, height)
    } catch {
      // A broken logo should not stop the quote from printing.
    }
  }

  // To / From, 39pt under the last date as before, and clear of the logo.
  let y = Math.max(223, label + 10)
  text("To", LEFT, y, { size: 7.5, color: MUTED })
  text("From", COL_FROM, y, { size: 7.5, color: MUTED })
  const block = (rows: string[], x: number, width: number) => {
    let line = y + 13
    rows.forEach((row, index) => {
      for (const part of wrap(row, width, index === 0 ? 8.5 : 7.8)) {
        text(part, x, line, { size: index === 0 ? 8.5 : 7.8 })
        line += 11.4
      }
    })
    return line
  }
  y = Math.max(block(data.to, LEFT, COL_FROM - LEFT - 16), block(data.from, COL_FROM, RIGHT - COL_FROM)) + 26

  const tableHeader = () => {
    text("#", LEFT, y, { size: 7.5, color: MUTED })
    text("Item", COL_ITEM, y, { size: 7.5, color: MUTED })
    text("Quantity", COL_QTY_CENTER, y, { size: 7.5, color: MUTED, align: "center" })
    text("Price", COL_PRICE_RIGHT, y, { size: 7.5, color: MUTED, align: "right" })
    text("Amount", RIGHT, y, { size: 7.5, color: MUTED, align: "right" })
    y += 9
    rule(y)
    y += 14
  }
  tableHeader()

  for (const row of data.lines) {
    const title = wrap(row.item || " ", ITEM_WIDTH, 8.5)
    const detail = row.description ? row.description.split(/\r?\n/).flatMap((part) => wrap(part || " ", DETAIL_WIDTH, 7.5)) : []
    const height = title.length * 11.5 + detail.length * 11 + 10
    if (y + height > BOTTOM) {
      doc.addPage()
      y = 64
      tableHeader()
    }
    text(row.number, LEFT, y, { size: 8.5, color: MUTED })
    text(row.quantity, COL_QTY_CENTER, y, { size: 8.5, align: "center" })
    text(row.price, COL_PRICE_RIGHT, y, { size: 8.5, align: "right" })
    text(row.amount, RIGHT, y, { size: 8.5, align: "right" })
    for (const part of title) {
      text(part, COL_ITEM, y, { size: 8.5 })
      y += 11.5
    }
    for (const part of detail) {
      text(part, COL_ITEM, y - 1.5, { size: 7.5 })
      y += 11
    }
    y += 2
    rule(y)
    y += 14
  }

  // Totals, right side, under the table.
  y += 10
  if (y + data.totals.length * 18 + (data.vatNote ? 14 : 0) + 20 > BOTTOM) {
    doc.addPage()
    y = 64
  }
  data.totals.forEach((total, index) => {
    const last = index === data.totals.length - 1
    text(total.label, COL_FROM, y, { size: 8.5, bold: last })
    text(total.value, RIGHT, y, { size: 8.5, bold: last, align: "right" })
    y += last ? 12 : 16
  })
  if (data.vatNote) {
    y += 2
    text(data.vatNote, COL_FROM, y, { size: 7.5, color: MUTED })
    y += 12
  }
  y += 8
  rule(y)
  y += 30

  const section = (label: string, value: string) => {
    if (!value) return
    const body = value.split(/\r?\n/).flatMap((part) => wrap(part || " ", RIGHT - LEFT, 7.5))
    if (y + 14 + body.length * 10.5 > BOTTOM) {
      doc.addPage()
      y = 64
    }
    text(label, LEFT, y, { size: 7.5, color: MUTED })
    y += 13
    for (const part of body) {
      text(part, LEFT, y, { size: 7.5 })
      y += 10.5
    }
    y += 16
  }
  section("Notes", data.notes)
  section("Payment details", data.paymentDetails)

  const pages = doc.getNumberOfPages()
  if (pages > 1) {
    for (let page = 1; page <= pages; page++) {
      doc.setPage(page)
      text(`Quote ${data.number} · Page ${page} of ${pages}`, RIGHT, PAGE_H - 32, { size: 7, color: MUTED, align: "right" })
    }
  }
  return doc.output("blob")
}
