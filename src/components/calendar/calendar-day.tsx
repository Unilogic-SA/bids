"use client"
import Link from "next/link"
import { useRef } from "react"
import { IconChevronRight } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { byDay, kindLabel, nextAfter, type CalendarItem } from "@/lib/calendar/items"
import { dayHeading } from "@/lib/calendar/range"
import { shortTitle } from "@/lib/calendar/short-title"
import { publicHoliday } from "@/lib/sa-holidays"
import { cn } from "@/lib/utils"
import { KIND_STYLES } from "./kinds"

/** What is on the chosen day and no other. An empty day says so, and points to the next one that isn't. */
export function CalendarDay({ day, today, now, items, onOpen, onDay }: { day: string; today: string; now: number; items: CalendarItem[]; onOpen: (item: CalendarItem) => void; onDay: (day: string) => void }) {
  const title = useRef<HTMLHeadingElement>(null)
  const heading = dayHeading(day, today)
  const holiday = publicHoliday(day)
  const own = byDay(items).get(day) ?? []
  const next = own.length ? null : nextAfter(items, day, now)
  return (
    <section aria-labelledby="calendar-day" className="rounded-xl bg-card px-4 py-3 ring-1 ring-border">
      <h2 ref={title} id="calendar-day" tabIndex={-1} className="text-sm/7 font-medium outline-none">
        {heading.name} <span className="font-normal text-muted-foreground">{heading.date}</span>
      </h2>
      {holiday ? <p className="text-xs text-muted-foreground">{holiday}, public holiday</p> : null}
      {own.length ? (
        <ul className="mt-1">
          {own.map((item) => (
            <li key={item.id}>
              <Row item={item} now={now} onOpen={() => onOpen(item)} />
            </li>
          ))}
        </ul>
      ) : (
        <Empty className="mt-2 items-start gap-3 rounded-none p-0 pb-1 text-left">
          <EmptyHeader className="items-start">
            <EmptyTitle>No tenders {day === today || heading.name === "Tomorrow" ? heading.name.toLowerCase() : `on ${heading.date}`}</EmptyTitle>
          </EmptyHeader>
          <EmptyContent className="items-start">
            <Button asChild>
              <Link href="/workspace">Go to Bids</Link>
            </Button>
          </EmptyContent>
        </Empty>
      )}
      {next ? (
        <Next
          item={next}
          today={today}
          onDay={() => {
            onDay(next.day)
            // This line goes away once it is pressed, so the keyboard moves on to the day it opened.
            title.current?.focus({ preventScroll: true })
          }}
        />
      ) : null}
    </section>
  )
}

/** The time, then what it is. Anywhere on it opens the bid. */
function Row({ item, now, onOpen }: { item: CalendarItem; now: number; onOpen: () => void }) {
  // A closing time that has passed is red, as on Bids and in notifications.
  const closed = item.kind === "closing" && Date.parse(item.at) < now
  const style = closed ? { dot: "bg-destructive", text: "text-destructive" } : KIND_STYLES[item.kind]
  return (
    <div className="relative -mx-2 flex items-start gap-3 rounded-lg px-2 py-2 hover:bg-muted">
      <span className="w-10 shrink-0 text-sm/5 tabular-nums">{item.time}</span>
      <span className="min-w-0 flex-1">
        <button
          type="button"
          onClick={onOpen}
          className="line-clamp-2 cursor-pointer text-left text-sm/5 font-medium wrap-anywhere outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
        >
          {item.title}
        </button>
        <span className="flex min-w-0 items-center gap-1.5 text-xs/5 text-muted-foreground">
          <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", style.dot)} />
          <span className={cn("shrink-0 font-medium", style.text)}>{kindLabel(item, now)}</span>
          {item.about ? <span className="truncate">{item.about}</span> : null}
        </span>
      </span>
    </div>
  )
}

/** The next date there is, from an empty day. Pressing it moves the calendar there. */
function Next({ item, today, onDay }: { item: CalendarItem; today: string; onDay: () => void }) {
  const { name, date } = dayHeading(item.day, today)
  const what = item.kind === "closing" ? "Closes" : item.compulsory ? "Compulsory briefing" : "Briefing"
  return (
    <button type="button" onClick={onDay} className="-mx-2 mt-3 flex w-[calc(100%+1rem)] cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50">
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-sm/5 wrap-anywhere">
          <span className="text-muted-foreground">Next:</span> <span className="font-medium">{shortTitle(item.title)}</span>
        </span>
        <span className="flex items-center gap-1.5 text-xs/5">
          <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", KIND_STYLES[item.kind].dot)} />
          <span className="text-muted-foreground">
            <span className={cn("font-medium", KIND_STYLES[item.kind].text)}>{what}</span> {name === "Today" || name === "Tomorrow" ? name.toLowerCase() : name} {date}
          </span>
        </span>
      </span>
      <IconChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
    </button>
  )
}
