export const SAST_TIME_ZONE = "Africa/Johannesburg"

const sastDateKeyFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: SAST_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
})

export function getSastDateKey(value: Date | string | number) {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return null

  const parts = sastDateKeyFormatter.formatToParts(date)
  const year = parts.find((part) => part.type === "year")?.value
  const month = parts.find((part) => part.type === "month")?.value
  const day = parts.find((part) => part.type === "day")?.value

  return year && month && day ? `${year}-${month}-${day}` : null
}

export function isSameSastDay(
  left: Date | string | number,
  right: Date | string | number
) {
  const leftKey = getSastDateKey(left)
  return leftKey !== null && leftKey === getSastDateKey(right)
}

export function differenceInSastCalendarDays(
  later: Date | string | number,
  earlier: Date | string | number
) {
  const laterKey = getSastDateKey(later)
  const earlierKey = getSastDateKey(earlier)
  if (!laterKey || !earlierKey) return null

  return (Date.parse(`${laterKey}T00:00:00Z`) - Date.parse(`${earlierKey}T00:00:00Z`)) /
    86_400_000
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

// South Africa is UTC+2 all year, so its clock is a plain shift. No time zone
// data is needed, and the server and the browser always write the same text.
function sastClock(value: Date | string | number | null | undefined) {
  if (value === null || value === undefined || value === "") return null
  const time = value instanceof Date ? value.getTime() : new Date(value).getTime()
  return Number.isNaN(time) ? null : new Date(time + 2 * 60 * 60 * 1000)
}

/** The app's one date format: "28 Dec 2026", in South African time. Empty when there is no date. */
export function formatSastDate(value: Date | string | number | null | undefined) {
  const date = sastClock(value)
  return date ? `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}` : ""
}

/** The app's one format for a date with its time: "28 Dec 2026, 12:00 SAST". */
export function formatSastDateTime(value: Date | string | number | null | undefined) {
  const date = sastClock(value)
  return date ? `${formatSastDate(value)}, ${date.toISOString().slice(11, 16)} SAST` : ""
}
