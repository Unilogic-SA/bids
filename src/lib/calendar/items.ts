import { publicHoliday } from "@/lib/sa-holidays"
import { SAST_TIME_ZONE, getSastDateKey } from "@/lib/sast-date"
import { buyerDisplayName, getMeaningfulText } from "@/lib/tenders/presentation"
import type { BidStage } from "@/lib/workspace/types"
import { dayHeading } from "./range"

/**
 * The calendar keeps no dates of its own: every item here is a date of a tender
 * in the workspace. Days are YYYY-MM-DD in South Africa, whatever the device is set to.
 */
export type CalendarKind = "closing" | "briefing"
export const KIND_NAMES: Record<CalendarKind, string> = { closing: "Closing", briefing: "Briefing" }

export type CalendarItem = {
  id: string
  kind: CalendarKind
  day: string
  /** The moment it happens, and that as a South African clock time. */
  at: string
  time: string
  title: string
  /** The buyer, or the briefing's venue. */
  about: string | null
  /** The bid it opens. */
  bidId: string
  /** The bid is only saved so far, so it comes after the ones being worked on. */
  saved: boolean
  compulsory: boolean
}
/** A bid as the calendar reads it, with its title and venue already chosen. */
export type CalendarBid = {
  id: string
  stage: BidStage
  title: string
  buyer: string | null
  closing_at: string | null
  briefing_datetime: string | null
  compulsory_briefing: boolean | null
  briefing_venue: string | null
}
/** From the first day up to, and not including, the last. Without a last day it has no end. */
export type DayRange = { from: string; to: string | null }

const clock = new Intl.DateTimeFormat("en-ZA", { timeZone: SAST_TIME_ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" })

/** The closings and briefings of these bids that fall in any of the ranges, each once. */
export function bidItems(bids: CalendarBid[], ranges: DayRange[]): CalendarItem[] {
  return bids.flatMap((bid) =>
    (["closing", "briefing"] as const).flatMap((kind): CalendarItem[] => {
      const at = kind === "closing" ? bid.closing_at : bid.briefing_datetime
      const day = at ? getSastDateKey(at) : null
      if (!at || !day || !ranges.some(({ from, to }) => day >= from && (to === null || day < to))) return []
      return [
        {
          id: `${kind}:${bid.id}`,
          kind,
          day,
          at: new Date(at).toISOString(),
          time: clock.format(new Date(at)),
          title: bid.title,
          about: (kind === "briefing" && getMeaningfulText(bid.briefing_venue)) || buyerDisplayName(bid.buyer),
          bidId: bid.id,
          saved: bid.stage === "saved",
          compulsory: kind === "briefing" && Boolean(bid.compulsory_briefing)
        }
      ]
    })
  )
}

/** By time, with bids only saved after the others at the same time. */
export const inOrder = (a: CalendarItem, b: CalendarItem) => a.at.localeCompare(b.at) || Number(a.saved) - Number(b.saved) || a.title.localeCompare(b.title) || a.id.localeCompare(b.id)

/** What is on each day, for the month. */
export function byDay(items: CalendarItem[]) {
  const days = new Map<string, CalendarItem[]>()
  for (const item of items) {
    const day = days.get(item.day)
    if (day) day.push(item)
    else days.set(item.day, [item])
  }
  return days
}

/** The first thing after this day that is still to come, from items in order. */
export const nextAfter = (items: CalendarItem[], day: string, now: number) => items.find((item) => item.day > day && Date.parse(item.at) >= now) ?? null

/** What kind of item it is, in the words people read. A closing time that has passed says so. */
export function kindLabel(item: CalendarItem, now: number) {
  if (item.kind === "briefing") return item.compulsory ? "Compulsory briefing" : KIND_NAMES.briefing
  return Date.parse(item.at) < now ? "Closed" : KIND_NAMES.closing
}

const count = (items: CalendarItem[], kind: CalendarKind, one: string, many: string) => {
  const number = items.filter((item) => item.kind === kind).length
  return number ? `${number} ${number === 1 ? one : many}` : null
}
/** A day of the month in words: "Friday 8 January 2027, 5 closing, 1 briefing". */
export function daySummary(day: string, items: CalendarItem[], today: string) {
  const heading = dayHeading(day, today)
  return [`${heading.name} ${heading.date}`, publicHoliday(day), count(items, "closing", "closing", "closing"), count(items, "briefing", "briefing", "briefings")].filter(Boolean).join(", ")
}
