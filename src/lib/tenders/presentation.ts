import { differenceInSastCalendarDays, SAST_TIME_ZONE } from "../sast-date"
import { parseTenderTimestamp } from "./timestamp"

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

/** Source text with its spacing tidied, or "" when it only says there is nothing to say. */
export function getMeaningfulText(value?: string | null) {
  const candidate = value?.replace(/\s+/g, " ").trim() || ""

  return ["not supplied", "not applicable", "n/a", "none", "-"].includes(
    candidate.toLocaleLowerCase("en-ZA")
  )
    ? ""
    : candidate
}

// Deadline tone: red inside 24 hours, amber up to five days, otherwise quiet.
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

  if (calendarDaysLeft !== null && calendarDaysLeft >= 2 && calendarDaysLeft <= 5) {
    return closing("soon", `Closes in ${calendarDaysLeft} days`)
  }

  return closing("open", `Closes ${dayFormatter.format(date)}`)
}
