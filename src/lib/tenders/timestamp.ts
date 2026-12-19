const DEFAULT_TIME_ZONE_OFFSET = "+02:00"

export function isElapsedTenderTimestamp(
  value?: string | null,
  now = Date.now()
) {
  const date = parseTenderTimestamp(value)
  return date !== null && date.getTime() <= now
}

/** A tender's date and time. Without an offset it is South African time; null when it isn't a real one. */
export function parseTenderTimestamp(value?: string | null) {
  const candidate = cleanText(value)
  const match = candidate.match(
    /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(Z|[+-]\d{2}:?\d{2})?$/i
  )

  if (!match) return null

  const [, year, month, day, hour, minute, second = "00", fraction, zone] =
    match
  const yearNumber = Number(year)
  const monthNumber = Number(month)
  const dayNumber = Number(day)
  const hourNumber = Number(hour)
  const minuteNumber = Number(minute)
  const secondNumber = Number(second)
  const millisecondNumber = Number(
    (fraction || "").padEnd(3, "0").slice(0, 3) || "0"
  )
  const calendarCheck = new Date(
    Date.UTC(
      yearNumber,
      monthNumber - 1,
      dayNumber,
      hourNumber,
      minuteNumber,
      secondNumber,
      millisecondNumber
    )
  )

  if (
    yearNumber < 1000 ||
    calendarCheck.getUTCFullYear() !== yearNumber ||
    calendarCheck.getUTCMonth() !== monthNumber - 1 ||
    calendarCheck.getUTCDate() !== dayNumber ||
    calendarCheck.getUTCHours() !== hourNumber ||
    calendarCheck.getUTCMinutes() !== minuteNumber ||
    calendarCheck.getUTCSeconds() !== secondNumber
  ) {
    return null
  }

  const offset = getTimeZoneOffset(zone || DEFAULT_TIME_ZONE_OFFSET)
  if (offset === null) return null

  const date = new Date(calendarCheck.getTime() - offset * 60_000)

  return Number.isNaN(date.getTime()) ? null : date
}

function getTimeZoneOffset(value: string) {
  if (value.toUpperCase() === "Z") return 0

  const match = value.match(/^([+-])(\d{2}):?(\d{2})$/)
  if (!match) return null

  const [, sign, hours, minutes] = match
  const hourNumber = Number(hours)
  const minuteNumber = Number(minutes)
  if (hourNumber > 23 || minuteNumber > 59) return null

  const offset = hourNumber * 60 + minuteNumber
  return sign === "+" ? offset : -offset
}

function cleanText(value?: string | null) {
  return value?.replace(/\s+/g, " ").trim() || ""
}
