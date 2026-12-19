import { SAST_TIME_ZONE, getSastDateKey } from "@/lib/sast-date"
import { getMeaningfulText } from "@/lib/tenders/presentation"
import { addDays } from "@/lib/workspace/todo-dates"
import type { BidStage } from "@/lib/workspace/types"

/**
 * The calendar keeps no dates of its own: every item here is worked out from a
 * bid. Days are YYYY-MM-DD in South Africa, whatever the device is set to.
 */
export type CalendarKind = "closing" | "briefing" | "todo"
export const KIND_LABELS: Record<CalendarKind, string> = { closing: "Closing", briefing: "Briefing", todo: "To-do" }

export type CalendarItem = {
  id: string
  kind: CalendarKind
  day: string
  /** The moment it happens, and that as a South African clock time. A to-do takes the whole day. */
  at: string | null
  time: string | null
  /** The bid's title, or the to-do's own name. */
  title: string
  /** Who or what it is for: the buyer, or a to-do's bid. */
  about: string | null
  bidId: string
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
        about: bid.buyer,
        bidId: bid.id,
        people: bid.assignees,
        saved: bid.stage === "saved",
        compulsory: kind === "briefing" && Boolean(bid.compulsory_briefing),
        venue: kind === "briefing" ? getMeaningfulText(bid.briefing_venue) || null : null,
        todo: null
      })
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
        id: `todo:${todo.id}`,
        kind: "todo",
        day,
        at: null,
        time: null,
        title: todo.label,
        about: bid.title,
        bidId: bid.id,
        people: todo.assignee_id ? [todo.assignee_id] : [],
        saved: false,
        compulsory: false,
        venue: null,
        todo: { id: todo.id, done: todo.completed_at !== null }
      }
    ]
  })
}

const later = (a: string | null, b: string | null) => (a === b ? 0 : a === null ? 1 : b === null ? -1 : a.localeCompare(b))
/** By day, then what has a time in that order, then to-dos with finished ones last. */
export const inOrder = (a: CalendarItem, b: CalendarItem) =>
  a.day.localeCompare(b.day) || later(a.at, b.at) || Number(a.todo?.done ?? 0) - Number(b.todo?.done ?? 0) || a.title.localeCompare(b.title) || a.id.localeCompare(b.id)

/** What to show: `mine` is a person's id to see only what is theirs. Finished to-dos stay out unless asked for. */
export type CalendarFilter = { mine: string | null; done: boolean }
export const filterItems = (items: CalendarItem[], { mine, done }: CalendarFilter) =>
  items.filter((item) => (!mine || item.people.includes(mine)) && (done || !item.todo?.done))

export const isLate = (item: CalendarItem, today: string) => Boolean(item.todo && !item.todo.done && item.day < today)

/** The same items with one to-do finished or reopened. */
export const withTodoDone = (items: CalendarItem[], todoId: string, done: boolean) =>
  items.map((item) => (item.todo?.id === todoId ? { ...item, todo: { ...item.todo, done } } : item))

/** What an item is, in words, for screen readers and tooltips. */
export function itemSummary(item: CalendarItem) {
  if (item.todo) return [item.todo.done ? "Finished to-do" : "To-do", item.title, item.about].filter(Boolean).join(", ")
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
  for (const item of [...items].sort(inOrder)) days.set(item.day, [...(days.get(item.day) ?? []), item])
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
