import { differenceInSastCalendarDays, SAST_TIME_ZONE } from "../sast-date"
import { parseTenderTimestamp } from "./calendar"

const dayFormatter = new Intl.DateTimeFormat("en-ZA", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: SAST_TIME_ZONE,
})

export function normalizeTenderTitle(value?: string | null) {
  if (!value) return null

  const title = value.replace(/\s+/g, " ").trim()
  const letters = title.match(/\p{L}/gu) || []
  if (!letters.length) return title

  const uppercaseLetters = letters.filter(
    (letter) => letter === letter.toLocaleUpperCase("en-ZA")
  )
  const isMostlyUppercase = uppercaseLetters.length / letters.length > 0.75

  if (!isMostlyUppercase) return title

  const sentenceCase = title
    .toLocaleLowerCase("en-ZA")
    .replace(/(^|[.!?]\s+)(\p{L})/gu, (_, prefix: string, letter: string) => {
      return `${prefix}${letter.toLocaleUpperCase("en-ZA")}`
    })

  return sentenceCase.replace(
    /\b(rfq|rfp|rfi|eoi|ict|ot|ntcsa|sita|scm|cidb|vat|bbbee|b-bbee|csd|ppe|hvac|ups|cctv|nersa|soc|ltd|pty)\b/giu,
    (match) => match.toLocaleUpperCase("en-ZA")
  )
}

// Deadline tone: red inside 24 hours, amber up to two calendar days, otherwise
// quiet. Amber is kept for genuinely close deadlines so it still means something
// on a list sorted by closing date.
// Primary (brand) colour is reserved for actions and never signals urgency.
const URGENCY_CLASS = {
  urgent: "text-destructive",
  soon: "text-warning",
  open: "text-muted-foreground",
  closed: "text-muted-foreground",
  none: "text-muted-foreground",
} as const

export type ClosingTone = keyof typeof URGENCY_CLASS

function closing(tone: ClosingTone, label: string) {
  return { tone, className: URGENCY_CLASS[tone], label }
}

export function formatClosingUrgency(value?: string | null, now = Date.now()) {
  if (!value) return closing("none", "Closing date TBC")

  const date = parseTenderTimestamp(value)
  if (!date) return closing("none", "Closing date TBC")

  const diffMs = date.getTime() - now
  if (diffMs <= 0) return closing("closed", "Closed")

  const dayMs = 24 * 60 * 60 * 1_000
  const hourMs = 60 * 60 * 1_000
  const minuteMs = 60 * 1_000

  if (diffMs < hourMs) {
    const minutesLeft = Math.max(1, Math.ceil(diffMs / minuteMs))
    return closing("urgent", `Closing in ${minutesLeft} ${minutesLeft === 1 ? "minute" : "minutes"}`)
  }

  if (diffMs < dayMs) {
    const hoursLeft = Math.max(1, Math.ceil(diffMs / hourMs))
    return closing("urgent", `Closing in ${hoursLeft} ${hoursLeft === 1 ? "hour" : "hours"}`)
  }

  const calendarDaysLeft = differenceInSastCalendarDays(date, now)

  if (calendarDaysLeft === 1) return closing("soon", "Closes tomorrow")

  if (calendarDaysLeft === 2) return closing("soon", "Closes in 2 days")

  return closing("open", `Closes ${dayFormatter.format(date)}`)
}

const shortDayFormatter = new Intl.DateTimeFormat("en-ZA", {
  day: "numeric",
  month: "short",
  timeZone: SAST_TIME_ZONE,
})

/**
 * One status-and-time tag per tender ("Open · closes in 12 days"). The tone
 * matches formatClosingUrgency, so urgency colour is decided in one place.
 */
export function formatTenderStatusTag(value?: string | null, now = Date.now()) {
  const urgency = formatClosingUrgency(value, now)
  if (urgency.tone !== "open") {
    return { tone: urgency.tone, label: urgency.tone === "none" ? "Open · closing date TBC" : urgency.label }
  }

  const date = parseTenderTimestamp(value!)!
  const days = differenceInSastCalendarDays(date, now) ?? 0
  if (days <= 13) return { tone: urgency.tone, label: `Open · closes in ${days} days` }
  if (days <= 62) {
    const weeks = Math.round(days / 7)
    return { tone: urgency.tone, label: `Open · closes in ${weeks} weeks` }
  }
  return { tone: urgency.tone, label: `Open · closes ${shortDayFormatter.format(date)}` }
}
