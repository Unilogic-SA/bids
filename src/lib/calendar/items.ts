import { publicHoliday } from "@/lib/sa-holidays"
import { SAST_TIME_ZONE, getSastDateKey } from "@/lib/sast-date"
import { getMeaningfulText } from "@/lib/tenders/presentation"
import type { BidStage } from "@/lib/workspace/types"
import { dayHeading, shortDate } from "./range"

/**
 * The calendar keeps no dates of its own: every item here is worked out from a
 * bid. Days are YYYY-MM-DD in South Africa, whatever the device is set to.
 */
export type CalendarKind = "closing" | "briefing" | "todo"
export const KIND_NAMES: Record<CalendarKind, string> = { closing: "Closing", briefing: "Briefing", todo: "To-do" }

export type CalendarItem = {
  id: string
  kind: CalendarKind
  day: string
  /** The moment it happens, and that as a South African clock time. A to-do takes the whole day. */
  at: string | null
  time: string | null
  /** The bid's title, or the to-do's own words. */
  title: string
  /** The buyer, the briefing's venue, or the bid a to-do belongs to. */
  about: string | null
  /** The bid it opens. */
  bidId: string
  /** The bid is only saved so far, so it comes after the ones being worked on. */
  saved: boolean
  compulsory: boolean
  todo: { id: string; done: boolean; assignee: string | null } | null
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
}
/** From the first day up to, and not including, the last. */
export type DayRange = { from: string; to: string }

const clock = new Intl.DateTimeFormat("en-ZA", { timeZone: SAST_TIME_ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" })

export function bidItems(bids: CalendarBid[], { from, to }: DayRange): CalendarItem[] {
  return bids.flatMap((bid) =>
    (["closing", "briefing"] as const).flatMap((kind): CalendarItem[] => {
      const at = kind === "closing" ? bid.closing_at : bid.briefing_datetime
      const day = at ? getSastDateKey(at) : null
      if (!at || !day || day < from || day >= to) return []
      return [
        {
          id: `${kind}:${bid.id}`,
          kind,
          day,
          at: new Date(at).toISOString(),
          time: clock.format(new Date(at)),
          title: bid.title,
          about: (kind === "briefing" && getMeaningfulText(bid.briefing_venue)) || bid.buyer,
          bidId: bid.id,
          saved: bid.stage === "saved",
          compulsory: kind === "briefing" && Boolean(bid.compulsory_briefing),
          todo: null
        }
      ]
    })
  )
}

/**
 * To-dos on these bids, on the day they are due. Ones on any other bid are left
 * out. A finished one stays, crossed out, until the end of the day it was finished.
 */
export function todoItems(todos: CalendarTodo[], bids: CalendarBid[], today: string): CalendarItem[] {
  const byId = new Map(bids.map((bid) => [bid.id, bid]))
  return todos.flatMap((todo): CalendarItem[] => {
    const bid = byId.get(todo.bid_id)
    if (!bid || !todo.due_on || (todo.completed_at && getSastDateKey(todo.completed_at) !== today)) return []
    return [
      {
        id: `todo:${todo.id}`,
        kind: "todo",
        day: todo.due_on,
        at: null,
        time: null,
        title: todo.label,
        about: bid.title,
        bidId: bid.id,
        saved: false,
        compulsory: false,
        todo: { id: todo.id, done: todo.completed_at !== null, assignee: todo.assignee_id }
      }
    ]
  })
}

const later = (a: string | null, b: string | null) => (a === b ? 0 : a === null ? 1 : b === null ? -1 : a.localeCompare(b))
/** By day, then what has a time in that order with bids only saved after the others, then to-dos with finished ones last. */
export const inOrder = (a: CalendarItem, b: CalendarItem) =>
  a.day.localeCompare(b.day) || later(a.at, b.at) || Number(a.saved) - Number(b.saved) || Number(a.todo?.done ?? 0) - Number(b.todo?.done ?? 0) || a.title.localeCompare(b.title) || a.id.localeCompare(b.id)

export const isLate = (item: CalendarItem, today: string) => Boolean(item.todo && !item.todo.done && item.day < today)

/** The same items with one to-do finished or reopened. */
export const withTodoDone = (items: CalendarItem[], todoId: string, done: boolean) =>
  items.map((item) => (item.todo?.id === todoId ? { ...item, todo: { ...item.todo, done } } : item))

/** What is still to happen on each day, for the month. */
export function byDay(items: CalendarItem[]) {
  const days = new Map<string, CalendarItem[]>()
  for (const item of items) {
    if (item.todo?.done) continue
    const day = days.get(item.day)
    if (day) day.push(item)
    else days.set(item.day, [item])
  }
  return days
}

export type ListDay = { day: string; items: CalendarItem[] }
/**
 * The chosen day, even when nothing is on it, then every later day that has
 * something. To-dos past their day count as today's, latest first.
 */
export function listDays(items: CalendarItem[], { from, to }: DayRange, today: string): ListDay[] {
  const days = new Map<string, CalendarItem[]>([[from, []]])
  for (const item of [...items].sort(inOrder)) if (item.day >= from && item.day < to) days.set(item.day, [...(days.get(item.day) ?? []), item])
  return [...days].map(([day, own]) => ({ day, items: day === today ? [...items.filter((item) => item.todo && item.day < today).sort((a, b) => b.day.localeCompare(a.day) || inOrder(a, b)), ...own] : own }))
}

/** What kind of item it is, in the words people read. A closing time that has passed says so. */
export function kindLabel(item: CalendarItem, today: string, now: number) {
  if (item.kind === "briefing") return item.compulsory ? "Compulsory briefing" : KIND_NAMES.briefing
  if (item.kind === "closing") return Date.parse(item.at!) < now ? "Closed" : KIND_NAMES.closing
  return isLate(item, today) ? `Overdue, ${shortDate(item.day)}` : KIND_NAMES.todo
}

const count = (items: CalendarItem[], kind: CalendarKind, one: string, many: string) => {
  const number = items.filter((item) => item.kind === kind).length
  return number ? `${number} ${number === 1 ? one : many}` : null
}
/** A day of the month in words: "Friday 8 January 2027, 5 closing, 1 to-do". */
export function daySummary(day: string, items: CalendarItem[], today: string) {
  const heading = dayHeading(day, today)
  return [`${heading.name} ${heading.date}`, publicHoliday(day), count(items, "closing", "closing", "closing"), count(items, "briefing", "briefing", "briefings"), count(items, "todo", "to-do", "to-dos")]
    .filter(Boolean)
    .join(", ")
}
