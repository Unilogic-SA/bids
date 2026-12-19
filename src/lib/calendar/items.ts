import { SAST_TIME_ZONE, getSastDateKey } from "@/lib/sast-date"
import { getMeaningfulText } from "@/lib/tenders/presentation"
import { addDays } from "@/lib/workspace/todo-dates"
import type { BidStage } from "@/lib/workspace/types"

/**
 * The calendar keeps no dates of its own: every item here is worked out from a
 * bid. Days are YYYY-MM-DD in South Africa, whatever the device is set to.
 */
export type CalendarKind = "closing" | "briefing"
export const CALENDAR_KINDS: readonly CalendarKind[] = ["closing", "briefing"]
export const KIND_LABELS: Record<CalendarKind, string> = { closing: "Closing", briefing: "Briefing" }

export type CalendarItem = {
  id: string
  kind: CalendarKind
  day: string
  /** The moment it happens, and that as a South African clock time. */
  at: string
  time: string
  title: string
  buyer: string | null
  bidId: string
  /** The bid is only saved so far, so it shows a little lighter. */
  saved: boolean
  compulsory: boolean
  venue: string | null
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
/** From the first day up to, and not including, the last. */
export type DayRange = { from: string; to: string }

const clock = new Intl.DateTimeFormat("en-ZA", { timeZone: SAST_TIME_ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" })

export function bidItems(bids: CalendarBid[], { from, to }: DayRange): CalendarItem[] {
  const items: CalendarItem[] = []
  for (const bid of bids)
    for (const kind of ["closing", "briefing"] as const) {
      const at = kind === "closing" ? bid.closing_at : bid.briefing_datetime
      const day = at ? getSastDateKey(at) : null
      if (!at || !day || day < from || day >= to) continue
      items.push({
        id: `${kind}:${bid.id}`,
        kind,
        day,
        at: new Date(at).toISOString(),
        time: clock.format(new Date(at)),
        title: bid.title,
        buyer: bid.buyer,
        bidId: bid.id,
        saved: bid.stage === "saved",
        compulsory: kind === "briefing" && Boolean(bid.compulsory_briefing),
        venue: kind === "briefing" ? getMeaningfulText(bid.briefing_venue) || null : null
      })
    }
  return items.sort(byMoment)
}

const byMoment = (a: CalendarItem, b: CalendarItem) => a.at.localeCompare(b.at) || a.title.localeCompare(b.title) || a.id.localeCompare(b.id)

/** What an item is, in words, for screen readers and tooltips. */
export function itemSummary(item: CalendarItem) {
  const what = item.kind === "closing" ? `Closes ${item.time}` : `${item.compulsory ? "Compulsory briefing" : "Briefing"} ${item.time}`
  return [what, item.title, item.venue].filter(Boolean).join(", ")
}

/** Empty days in a row, before today's or between two others, that get a line of their own. */
export const QUIET_DAYS = 3
export type AgendaPart = { type: "day"; day: string; items: CalendarItem[] } | { type: "quiet"; until: string }

/**
 * Days with something on them, in order. A stretch of empty days is one "until"
 * part; a shorter gap, such as a weekend, is just skipped. A quiet today always
 * says so, since that is the first thing people look for.
 */
export function agendaParts(items: CalendarItem[], from: string, today: string): AgendaPart[] {
  const days = new Map<string, CalendarItem[]>()
  for (const item of items) days.set(item.day, [...(days.get(item.day) ?? []), item])
  const parts: AgendaPart[] = []
  let next = from
  for (const day of [...days.keys()].sort()) {
    const quietToday = next === today && day > today
    if (quietToday || day >= addDays(next, QUIET_DAYS)) parts.push({ type: "quiet", until: day })
    parts.push({ type: "day", day, items: days.get(day)! })
    next = addDays(day, 1)
  }
  return parts
}
