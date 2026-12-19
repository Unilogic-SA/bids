import { addDays } from "@/lib/workspace/todo-dates"

/**
 * South African public holidays, worked out from the Public Holidays Act 36 of
 * 1994. Days are YYYY-MM-DD in South Africa. One-off holidays the President
 * declares, such as an election day, are not in the Act and not here.
 */
const FIXED: readonly (readonly [monthDay: string, name: string])[] = [
  ["01-01", "New Year’s Day"],
  ["03-21", "Human Rights Day"],
  ["04-27", "Freedom Day"],
  ["05-01", "Workers’ Day"],
  ["06-16", "Youth Day"],
  ["08-09", "National Women’s Day"],
  ["09-24", "Heritage Day"],
  ["12-16", "Day of Reconciliation"],
  ["12-25", "Christmas Day"],
  ["12-26", "Day of Goodwill"]
]

/** Easter Sunday in the Gregorian calendar (the Meeus/Jones/Butcher method). */
function easterSunday(year: number) {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const n = h + l - 7 * m + 114
  return `${year}-${String(Math.floor(n / 31)).padStart(2, "0")}-${String((n % 31) + 1).padStart(2, "0")}`
}

const years = new Map<string, Map<string, string>>()

function holidaysIn(year: string) {
  const known = years.get(year)
  if (known) return known
  const easter = easterSunday(Number(year))
  const days: [string, string][] = [...FIXED.map(([monthDay, name]): [string, string] => [`${year}-${monthDay}`, name]), [addDays(easter, -2), "Good Friday"], [addDays(easter, 1), "Family Day"]]
  const holidays = new Map<string, string>()
  // Two can land on one day, as Human Rights Day and Good Friday did in 2008.
  for (const [day, name] of days) holidays.set(day, holidays.has(day) ? `${holidays.get(day)} and ${name}` : name)
  // One on a Sunday makes the Monday after it a holiday too, unless that Monday already is one.
  for (const [day, name] of [...holidays]) {
    const monday = addDays(day, 1)
    if (new Date(`${day}T00:00:00Z`).getUTCDay() === 0 && !holidays.has(monday)) holidays.set(monday, `${name} observed`)
  }
  years.set(year, holidays)
  return holidays
}

/** The name of the public holiday on a day, or null. */
export const publicHoliday = (day: string) => holidaysIn(day.slice(0, 4)).get(day) ?? null
