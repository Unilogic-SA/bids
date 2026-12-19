import { quoteLabel } from "@/lib/quotes/presentation"
import { publicHoliday } from "@/lib/sa-holidays"
import { SAST_TIME_ZONE, getSastDateKey } from "@/lib/sast-date"
import { getMeaningfulText } from "@/lib/tenders/presentation"
import { addDays } from "@/lib/workspace/todo-dates"
import type { BidStage } from "@/lib/workspace/types"

/**
 * The calendar keeps no dates of its own: every item here is worked out from a
 * bid or a quote. Days are YYYY-MM-DD in South Africa, whatever the device is set to.
 */
export type CalendarKind = "closing" | "briefing" | "todo" | "quote" | "next"
export const KIND_LABELS: Record<CalendarKind, string> = { closing: "Closing", briefing: "Briefing", todo: "To-do", quote: "Quote", next: "Next step" }
/** What can be shown or hidden: every kind of item, and public holidays. */
export const CALENDAR_FILTERS = ["closing", "briefing", "todo", "holiday", "quote", "next"] as const
export type CalendarFilterId = (typeof CALENDAR_FILTERS)[number]
export const FILTER_LABELS: Record<CalendarFilterId, string> = { closing: "Closing", briefing: "Briefing", todo: "To-dos", holiday: "Holidays", quote: "Quote valid until", next: "Next steps" }
export const FILTER_DEFAULTS: Record<CalendarFilterId, boolean> = { closing: true, briefing: true, todo: true, holiday: true, quote: false, next: false }

export type CalendarItem = {
  id: string
  kind: CalendarKind
  day: string
  /** The moment it happens, and that as a South African clock time. Only tender dates have one; the rest take the whole day. */
  at: string | null
  time: string | null
  /** The bid's title, or the to-do's or next step's own words. */
  title: string
  /** Who or what it is for: the buyer, or the bid a to-do belongs to. */
  about: string | null
  /** The bid it opens. A quote opens itself instead. */
  bidId: string | null
  quoteId: string | null
  /** Whose it is: the people on the bid, or the person the to-do is given to. */
  people: string[]
  /** The bid is only saved so far, so it shows a little lighter. */
  saved: boolean
  compulsory: boolean
  venue: string | null
  todo: { id: string; done: boolean } | null
}
export type CalendarTodo = { id: string; bid_id: string; label: string; due_on: string | null; completed_at: string | null; assignee_id: string | null }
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
  assignees: string[]
  next_action: string | null
  next_action_due_at: string | null
}
export type CalendarQuote = { id: string; number: number; revision: number; subject: string; client_name: string; valid_until: string | null; workspace_bid_id: string | null }
/** From the first day up to, and not including, the last. */
export type DayRange = { from: string; to: string }

const clock = new Intl.DateTimeFormat("en-ZA", { timeZone: SAST_TIME_ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" })

/** What an item has unless it says otherwise: a whole day, on a bid. */
const WHOLE_DAY = { at: null, time: null, quoteId: null, saved: false, compulsory: false, venue: null, todo: null }

export function bidItems(bids: CalendarBid[], { from, to }: DayRange): CalendarItem[] {
  const items: CalendarItem[] = []
  for (const bid of bids) {
    const due = bid.next_action_due_at ? getSastDateKey(bid.next_action_due_at) : null
    if (due && due >= from && due < to)
      items.push({ ...WHOLE_DAY, id: `next:${bid.id}`, kind: "next", day: due, title: getMeaningfulText(bid.next_action) || "Next step", about: bid.title, bidId: bid.id, people: bid.assignees, saved: bid.stage === "saved" })
    for (const kind of ["closing", "briefing"] as const) {
      const at = kind === "closing" ? bid.closing_at : bid.briefing_datetime
      const day = at ? getSastDateKey(at) : null
      if (!at || !day || day < from || day >= to) continue
      items.push({
        ...WHOLE_DAY,
        id: `${kind}:${bid.id}`,
        kind,
        day,
        at: new Date(at).toISOString(),
        time: clock.format(new Date(at)),
        title: bid.title,
        about: bid.buyer,
        bidId: bid.id,
        people: bid.assignees,
        saved: bid.stage === "saved",
        compulsory: kind === "briefing" && Boolean(bid.compulsory_briefing),
        venue: kind === "briefing" ? getMeaningfulText(bid.briefing_venue) || null : null
      })
    }
  }
  return items
}

/** To-dos on these bids, on the day they are due. Ones on any other bid are left out. */
export function todoItems(todos: CalendarTodo[], bids: CalendarBid[], { from, to }: DayRange): CalendarItem[] {
  const byId = new Map(bids.map((bid) => [bid.id, bid]))
  return todos.flatMap((todo): CalendarItem[] => {
    const bid = byId.get(todo.bid_id)
    const day = todo.due_on
    if (!bid || !day || day < from || day >= to) return []
    return [
      {
        ...WHOLE_DAY,
        id: `todo:${todo.id}`,
        kind: "todo",
        day,
        title: todo.label,
        about: bid.title,
        bidId: bid.id,
        people: todo.assignee_id ? [todo.assignee_id] : [],
        todo: { id: todo.id, done: todo.completed_at !== null }
      }
    ]
  })
}

/** The last day each Sent quote holds. It belongs to the people on its bid; `bids` need not have them all. */
export function quoteItems(quotes: CalendarQuote[], bids: CalendarBid[], { from, to }: DayRange): CalendarItem[] {
  const byId = new Map(bids.map((bid) => [bid.id, bid]))
  return quotes.flatMap((quote): CalendarItem[] => {
    const day = quote.valid_until
    if (!day || day < from || day >= to) return []
    const name = `Quote ${quoteLabel(quote)}`
    return [
      {
        ...WHOLE_DAY,
        id: `quote:${quote.id}`,
        kind: "quote",
        day,
        title: quote.client_name.trim() ? `${name} for ${quote.client_name.trim()}` : name,
        about: ["Last day it is valid", quote.subject.trim()].filter(Boolean).join(" · "),
        bidId: null,
        quoteId: quote.id,
        people: (quote.workspace_bid_id && byId.get(quote.workspace_bid_id)?.assignees) || []
      }
    ]
  })
}

const later = (a: string | null, b: string | null) => (a === b ? 0 : a === null ? 1 : b === null ? -1 : a.localeCompare(b))
/** By day, then what has a time in that order with bids only saved after the others, then the rest with finished to-dos last. */
export const inOrder = (a: CalendarItem, b: CalendarItem) =>
  a.day.localeCompare(b.day) || later(a.at, b.at) || Number(a.saved) - Number(b.saved) || Number(a.todo?.done ?? 0) - Number(b.todo?.done ?? 0) || a.title.localeCompare(b.title) || a.id.localeCompare(b.id)

/** What to show: `mine` is a person's id to see only what is theirs. Finished to-dos stay out unless asked for. */
export type CalendarFilter = { show: Record<CalendarFilterId, boolean>; mine: string | null; done: boolean }
export const filterItems = (items: CalendarItem[], { show, mine, done }: CalendarFilter) =>
  items.filter((item) => show[item.kind] && (!mine || item.people.includes(mine)) && (done || !item.todo?.done))

/** What the calendar shows before anyone changes a filter, for lists of it elsewhere. */
export const defaultItems = (items: CalendarItem[]) => filterItems(items, { show: FILTER_DEFAULTS, mine: null, done: false })

export const isLate = (item: CalendarItem, today: string) => Boolean(item.todo && !item.todo.done && item.day < today)

/** The same items with one to-do finished or reopened. */
export const withTodoDone = (items: CalendarItem[], todoId: string, done: boolean) =>
  items.map((item) => (item.todo?.id === todoId ? { ...item, todo: { ...item.todo, done } } : item))

/** The same items with one to-do due on another day. */
export const withTodoDay = (items: CalendarItem[], todoId: string, day: string) =>
  items.map((item) => (item.todo?.id === todoId ? { ...item, day } : item)).sort(inOrder)

/** What an item is, in words, for screen readers and tooltips. */
export function itemSummary(item: CalendarItem) {
  if (item.todo) return [item.todo.done ? "Finished to-do" : "To-do", item.title, item.about].filter(Boolean).join(", ")
  if (item.kind === "quote") return [item.title, item.about].filter(Boolean).join(", ")
  if (item.kind === "next") return ["Next step", item.title, item.about].filter(Boolean).join(", ")
  const what = item.kind === "closing" ? `Closes ${item.time}` : `${item.compulsory ? "Compulsory briefing" : "Briefing"} ${item.time}`
  return [what, item.title, item.venue].filter(Boolean).join(", ")
}

/** Empty days in a row, before today's or between two others, that get a line of their own. */
export const QUIET_DAYS = 3
export type AgendaPart = { type: "day"; day: string; holiday: string | null; items: CalendarItem[] } | { type: "quiet"; until: string }

/**
 * Days with something on them, in order. A stretch of empty days is one "until"
 * part; a shorter gap, such as a weekend, is just skipped. A quiet today always
 * says so, since that is the first thing people look for. A public holiday has
 * its own day, but nothing is due on it, so it doesn't end an empty stretch.
 */
export function agendaParts(items: CalendarItem[], { from, to }: DayRange, today: string, holidays: boolean): AgendaPart[] {
  const holiday = (day: string) => (holidays ? publicHoliday(day) : null)
  const days = new Map<string, CalendarItem[]>()
  for (const item of [...items].sort(inOrder)) days.set(item.day, [...(days.get(item.day) ?? []), item])
  const parts: AgendaPart[] = []
  const holidaysUpTo = (start: string, end: string) => {
    for (let day = start; day < end; day = addDays(day, 1)) if (holiday(day)) parts.push({ type: "day", day, holiday: holiday(day), items: [] })
  }
  let next = from
  for (const day of [...days.keys()].sort()) {
    const quietToday = next === today && day > today
    if (quietToday || day >= addDays(next, QUIET_DAYS)) parts.push({ type: "quiet", until: day })
    holidaysUpTo(next, day)
    parts.push({ type: "day", day, holiday: holiday(day), items: days.get(day)! })
    next = addDays(day, 1)
  }
  holidaysUpTo(next, to)
  return parts
}

/** The hours a week shows: the working day, made longer when something falls outside it. */
export function weekHours(items: CalendarItem[]) {
  const hours = items.flatMap((item) => (item.time ? [Number(item.time.slice(0, 2))] : []))
  return { from: Math.min(8, ...hours), to: Math.max(17, ...hours.map((hour) => hour + 1)) }
}
