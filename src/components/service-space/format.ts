import { formatSastDate } from "@/lib/sast-date"

const ZONE = "Africa/Johannesburg"
const clock = new Intl.DateTimeFormat("en-ZA", { timeZone: ZONE, hour: "2-digit", minute: "2-digit", hour12: false })
const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE })
const weekday = new Intl.DateTimeFormat("en-ZA", { timeZone: ZONE, weekday: "long" })

const DAY = 24 * 60 * 60_000

/** 14:05 */
export const timeOf = (at: string) => clock.format(new Date(at))
/** 13 Dec 2026 */
export const dateOf = (at: string) => formatSastDate(at)

/** "Today", "Yesterday", "Wednesday", then the date. */
export function dayOf(at: string, now = Date.now()) {
  const key = dayKey.format(new Date(at))
  if (key === dayKey.format(now)) return "Today"
  if (key === dayKey.format(now - DAY)) return "Yesterday"
  return now - Date.parse(at) < 6 * DAY ? weekday.format(new Date(at)) : formatSastDate(at)
}

/** The time today, else the day: short enough for the end of a list row. */
export function whenOf(at: string, now = Date.now()) {
  const key = dayKey.format(new Date(at))
  if (key === dayKey.format(now)) return timeOf(at)
  if (key === dayKey.format(now - DAY)) return "Yesterday"
  return formatSastDate(at)
}
