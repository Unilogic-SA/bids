import { formatSastDate, formatSastDateTime } from "@/lib/sast-date"

/**
 * "About this tender": two or three plain sentences assembled from the
 * notice's own fields. No generated text: every clause comes from a field, and
 * a clause is left out when its field is empty.
 */
export type TenderAboutInput = {
  buyer?: string | null
  subject?: string | null
  province?: string | null
  closingAt?: string | null
  closed?: boolean
  compulsoryBriefing?: boolean | null
  briefingAt?: string | null
  documentCount?: number | null
  now?: Date
}

/** "19 Dec 2026, 11:00 SAST", or without the time at midnight. */
export function formatNoticeDate(value?: string | null) {
  const text = formatSastDateTime(value)
  if (!text) return null
  return text.endsWith(", 00:00 SAST") ? formatSastDate(value) : text
}

/** Lower-case the first letter only when the first word is an ordinary word. */
/**
 * Notices often open with words the sentence already says ("For the…",
 * "Request for proposal for…"), which would read "asking for bids for for…".
 */
const LEADING_ASK =
  /^(?:(?:request|invitation)\s+(?:for|to)\s+(?:a\s+)?(?:proposals?|bids?|quotations?|quotes?|tenders?)\b\s*(?:[:\-–]\s*)?)?(?:for\s+)?/i

function inSentence(subject: string) {
  const trimmed = subject.trim().replace(/[.;:,\s]+$/, "")
  const stripped = trimmed.replace(LEADING_ASK, "")
  const text = stripped || trimmed
  const first = text.split(/\s+/)[0] || ""
  if (first.length > 1 && first.slice(1) === first.slice(1).toLowerCase())
    return text.charAt(0).toLowerCase() + text.slice(1)
  return text
}

export function buildTenderAbout(input: TenderAboutInput): string[] {
  const now = input.now ?? new Date()
  const buyer = input.buyer?.trim()
  const subject = input.subject?.trim()
  const place =
    input.province && input.province.trim() && input.province !== "National"
      ? ` in ${input.province.trim()}`
      : ""
  const sentences: string[] = []

  if (buyer && subject)
    sentences.push(
      `${buyer} ${input.closed ? "asked" : "is asking"} for bids for ${inSentence(subject)}${place}.`
    )
  else if (subject)
    sentences.push(
      `This notice ${input.closed ? "asked" : "asks"} for bids for ${inSentence(subject)}${place}.`
    )

  const closing = formatNoticeDate(input.closingAt)
  const briefing = formatNoticeDate(input.briefingAt)
  const briefingPast =
    input.briefingAt && new Date(input.briefingAt).getTime() < now.getTime()
  let deadline = closing ? `Bids ${input.closed ? "closed" : "close"} on ${closing}` : ""
  if (input.compulsoryBriefing && !input.closed) {
    const clause = briefing
      ? briefingPast
        ? `the compulsory briefing was on ${briefing}`
        : `there is a compulsory briefing on ${briefing}`
      : "the briefing is compulsory"
    deadline = deadline
      ? `${deadline}, and ${clause}`
      : clause.charAt(0).toUpperCase() + clause.slice(1)
  }
  if (deadline) sentences.push(`${deadline}.`)

  const count = input.documentCount ?? 0
  if (count > 0)
    sentences.push(
      `The notice comes with ${count === 1 ? "one document" : `${count} documents`} to download.`
    )

  return sentences
}
