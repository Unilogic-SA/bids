const ZONE = "Africa/Johannesburg"
const clock = new Intl.DateTimeFormat("en-ZA", { timeZone: ZONE, hour: "2-digit", minute: "2-digit", hour12: false })
const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE })
const shortDay = new Intl.DateTimeFormat("en-ZA", { timeZone: ZONE, day: "numeric", month: "short" })
const fullDay = new Intl.DateTimeFormat("en-ZA", { timeZone: ZONE, day: "numeric", month: "long", year: "numeric" })
const weekday = new Intl.DateTimeFormat("en-ZA", { timeZone: ZONE, weekday: "long" })

const DAY = 24 * 60 * 60_000

/** 14:05 */
export const timeOf = (at: string) => clock.format(new Date(at))
/** 13 December 2026 */
export const dateOf = (at: string) => fullDay.format(new Date(at))

/** "Today", "Yesterday", "Wednesday", then the date. */
export function dayOf(at: string, now = Date.now()) {
  const key = dayKey.format(new Date(at))
  if (key === dayKey.format(now)) return "Today"
  if (key === dayKey.format(now - DAY)) return "Yesterday"
  return now - Date.parse(at) < 6 * DAY ? weekday.format(new Date(at)) : fullDay.format(new Date(at))
}

/** The time today, else the day: short enough for the end of a list row. */
export function whenOf(at: string, now = Date.now()) {
  const key = dayKey.format(new Date(at))
  if (key === dayKey.format(now)) return timeOf(at)
  if (key === dayKey.format(now - DAY)) return "Yesterday"
  return shortDay.format(new Date(at))
}
