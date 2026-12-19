import { addDays } from "@/lib/workspace/todo-dates"
import type { DayRange } from "./items"

export const CALENDAR_VIEWS = ["month", "week", "agenda"] as const
export type CalendarView = (typeof CALENDAR_VIEWS)[number]
export const VIEW_LABELS: Record<CalendarView, string> = { month: "Month", week: "Week", agenda: "Agenda" }

/** How far the agenda looks ahead, and how far its arrows move. */
export const AGENDA_DAYS = 56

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
/** Every day a view shows. A month shows whole weeks, Monday to Sunday. */
export function viewRange(view: CalendarView, day: string): DayRange {
  if (view === "agenda") return { from: day, to: addDays(day, AGENDA_DAYS) }
  if (view === "week") return { from: weekStart(day), to: addDays(weekStart(day), 7) }
  const next = monthStart(day, 1)
  return { from: weekStart(monthStart(day)), to: addDays(weekStart(addDays(next, -1)), 7) }
}
/** Today and the six days after it. */
export const weekAhead = (today: string): DayRange => ({ from: today, to: addDays(today, 7) })
/** Where the arrows go from here. */
export function stepDay(view: CalendarView, day: string, step: 1 | -1) {
  return view === "agenda" ? addDays(day, step * AGENDA_DAYS) : view === "week" ? addDays(weekStart(day), step * 7) : monthStart(day, step)
}

const format = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...options })
const month = format({ month: "long", year: "numeric" })
const dayOnly = format({ day: "numeric" })
const short = format({ day: "numeric", month: "short" })
const full = format({ day: "numeric", month: "short", year: "numeric" })
const weekday = format({ weekday: "long" })
const weekdayShort = format({ weekday: "short" })
const dayMonth = format({ day: "numeric", month: "long" })

/** "December 2026", or "21 – 27 Dec 2026" for the days in view. */
export function viewTitle(view: CalendarView, day: string) {
  if (view === "month") return month.format(date(day))
  const { from, to } = viewRange(view, day)
  const last = addDays(to, -1)
  return `${(from.slice(0, 7) === last.slice(0, 7) ? dayOnly : from.slice(0, 4) === last.slice(0, 4) ? short : full).format(date(from))} – ${full.format(date(last))}`
}
/** "Monday 21 December", with "Today" or "Tomorrow" in place of the weekday, and the year when it isn't this one. */
export function dayHeading(day: string, today: string) {
  const name = day === today ? "Today" : day === addDays(today, 1) ? "Tomorrow" : weekday.format(date(day))
  return { name, date: `${dayMonth.format(date(day))}${day.slice(0, 4) === today.slice(0, 4) ? "" : ` ${day.slice(0, 4)}`}` }
}
export const longDay = (day: string, today: string) => {
  const heading = dayHeading(day, today)
  return day > addDays(today, 1) || day < today ? `${heading.name} ${heading.date}` : heading.name.toLowerCase()
}
/** "Today", "Tomorrow" or "Wed 23 Dec", for a list with little room. */
export const shortDay = (day: string, today: string) =>
  day === today ? "Today" : day === addDays(today, 1) ? "Tomorrow" : `${weekdayShort.format(date(day))} ${short.format(date(day))}`
