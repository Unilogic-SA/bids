/** Calendar dates as YYYY-MM-DD, the form fields and the database use. */

/** Local midnight of that day, for a calendar; null when it isn't a real date. */
export function parseDay(value: string | null | undefined) {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? "")
  if (!parts) return null
  const [year, month, day] = parts.slice(1).map(Number)
  const date = new Date(year, month - 1, day)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null
}

export function dayString(date: Date) {
  return [String(date.getFullYear()).padStart(4, "0"), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-")
}
