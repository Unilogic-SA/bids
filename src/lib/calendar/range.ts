import { addDays } from "@/lib/workspace/todo-dates"
import type { DayRange } from "./items"

const date = (day: string) => new Date(`${day}T00:00:00Z`)
const key = (year: number, month: number) => new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10)

/** The Monday of the week a day is in. */
export function weekStart(day: string) {
  return addDays(day, -((date(day).getUTCDay() + 6) % 7))
}
/** The first of the month, some months on. */
export function monthStart(day: string, months = 0) {
  return key(date(day).getUTCFullYear(), date(day).getUTCMonth() + months)
}
/** The days the month shows: whole weeks, Monday to Sunday. */
export function shownRange(day: string) {
  const last = weekStart(addDays(monthStart(day, 1), -1))
  return { from: weekStart(monthStart(day)), to: addDays(last, 7) }
}

/** Months before today's read with everything after it, so moving between them waits for nothing. */
const BEFORE = -2
/**
 * The days to read: from shortly before today with no end, since tenders close
 * within months, and what comes next must always be known. An older month is
 * read as well when it is shown.
 */
export function readRanges(day: string, today: string): DayRange[] {
  const shown = shownRange(day)
  const near = { from: weekStart(monthStart(today, BEFORE)), to: null }
  return shown.from >= near.from ? [near] : [shown, near]
}
/** The day to choose in the month before or after: today when it is there, or else the first. */
export function stepMonth(day: string, step: number, today: string) {
  const month = monthStart(day, step)
  return month === monthStart(today) ? today : month
}

const format = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...options })
const month = format({ month: "long", year: "numeric" })
const weekday = format({ weekday: "long" })
const dayMonth = format({ day: "numeric", month: "long" })

/** "December 2026". */
export const monthTitle = (day: string) => month.format(date(day))
/** "Monday" and "21 December", with "Today" or "Tomorrow" in place of the weekday, and the year when it isn't this one. */
export function dayHeading(day: string, today: string) {
  const name = day === today ? "Today" : day === addDays(today, 1) ? "Tomorrow" : weekday.format(date(day))
  return { name, date: `${dayMonth.format(date(day))}${day.slice(0, 4) === today.slice(0, 4) ? "" : ` ${day.slice(0, 4)}`}` }
}
