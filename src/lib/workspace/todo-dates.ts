import { getSastDateKey } from "@/lib/sast-date"

/** To-do due dates are calendar days (YYYY-MM-DD) in Africa/Johannesburg. */
const DAY = 86_400_000
const toTime = (key: string) => Date.parse(`${key}T00:00:00Z`)
const fromTime = (time: number) => new Date(time).toISOString().slice(0, 10)

export function sastToday(now: number | Date = Date.now()) {
  return getSastDateKey(now)!
}
export function addDays(key: string, days: number) {
  return fromTime(toTime(key) + days * DAY)
}
/** The SAST day before the tender closes, or null with no closing date. */
export function dayBeforeClosing(closingAt: string | null | undefined) {
  const closing = closingAt ? getSastDateKey(closingAt) : null
  return closing ? addDays(closing, -1) : null
}
/** True when a due date falls after the SAST day the tender closes. */
export function dueAfterClosing(dueOn: string | null, closingAt: string | null | undefined) {
  const closing = closingAt ? getSastDateKey(closingAt) : null
  return Boolean(dueOn && closing && dueOn > closing)
}
export function isOverdue(dueOn: string | null, now: number | Date = Date.now()) {
  return Boolean(dueOn && dueOn < sastToday(now))
}
const weekday = new Intl.DateTimeFormat("en-ZA", { weekday: "short", timeZone: "UTC" })
const shortDate = new Intl.DateTimeFormat("en-ZA", { day: "numeric", month: "short", timeZone: "UTC" })
const longDate = new Intl.DateTimeFormat("en-ZA", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
/** "Today", "Tomorrow", a weekday within the week ahead, or a short date. */
export function dueLabel(dueOn: string, now: number | Date = Date.now()) {
  const today = sastToday(now)
  const days = Math.round((toTime(dueOn) - toTime(today)) / DAY)
  if (days === 0) return "Today"
  if (days === 1) return "Tomorrow"
  const date = new Date(toTime(dueOn))
  if (days > 1 && days < 7) return weekday.format(date)
  return dueOn.slice(0, 4) === today.slice(0, 4) ? shortDate.format(date) : longDate.format(date)
}
/** Up to two letters for an avatar. */
export function initials(name: string) {
  const words = name.replace(/@.*/, "").split(/[\s._-]+/).filter(Boolean)
  const letters = words.length > 1 ? words[0][0] + words[words.length - 1][0] : (words[0] ?? "?").slice(0, 2)
  return letters.toUpperCase()
}
