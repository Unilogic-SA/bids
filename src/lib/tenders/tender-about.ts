import { SAST_TIME_ZONE } from "@/lib/sast-date"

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

const partsFormatter = new Intl.DateTimeFormat("en-ZA", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: SAST_TIME_ZONE,
})

/** "Friday 19 December 2026 at 11:00", or without the time at midnight. */
export function formatLongSastDate(value?: string | null) {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  const part = Object.fromEntries(
    partsFormatter.formatToParts(date).map((item) => [item.type, item.value])
  ) as Record<string, string>
  const day = `${part.weekday} ${part.day} ${part.month} ${part.year}`
  const time = `${part.hour === "24" ? "00" : part.hour}:${part.minute}`
  return time === "00:00" ? day : `${day} at ${time}`
}

/** Lower-case the first letter only when the first word is an ordinary word. */
/**
 * Notices often open with words the sentence already says ("For the…",
 * "Request for proposal for…"), which would read "asking for bids for for…".
 */
const LEADING_ASK =
  /^(?:(?:request|invitation)\s+(?:for|to)\s+(?:a\s+)?(?:proposals?|bids?|quotations?|quotes?|tenders?|tender)\s*(?:[:\-–]\s*)?)?(?:for\s+)?/i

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

  const closing = formatLongSastDate(input.closingAt)
  const briefing = formatLongSastDate(input.briefingAt)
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
