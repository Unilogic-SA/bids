"use client"
import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { useIsMobile } from "@/hooks/use-mobile"
import { defaultItems, itemSummary, KIND_LABELS, type CalendarItem } from "@/lib/calendar/items"
import { shortDay, weekAhead } from "@/lib/calendar/range"
import { cn } from "@/lib/utils"
import { KIND_STYLES } from "./kinds"
import { useCalendar } from "./use-calendar"

/** Longer than this and the bids themselves are pushed off the screen. */
const MOST = { desktop: 5, phone: 3 }

/** What the calendar has for today and the six days after. Nothing at all when that is empty or can't be read. */
export function ThisWeek({ today, refresh, onOpen }: { today: string; refresh: number; onOpen: (item: CalendarItem) => void }) {
  const { data } = useCalendar(weekAhead(today), refresh)
  const most = useIsMobile() ? MOST.phone : MOST.desktop
  const items = data ? defaultItems(data.items) : []
  if (!items.length) return null
  const more = items.length - most
  return (
    <section aria-labelledby="this-week">
      <h2 id="this-week" className="mb-2 text-sm font-medium">
        This week
      </h2>
      <ul className="divide-y overflow-hidden rounded-xl bg-card ring-1 ring-border">
        {items.slice(0, most).map((item) => (
          <li key={item.id}>
            <WeekRow item={item} day={shortDay(item.day, today)} onOpen={() => onOpen(item)} />
          </li>
        ))}
        {more > 0 ? (
          <li>
            <Link href="/workspace/calendar" className="block px-4 py-2.5 text-sm text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset">
              {more} more on the calendar
            </Link>
          </li>
        ) : null}
      </ul>
    </section>
  )
}

function WeekRow({ item, day, onOpen }: { item: CalendarItem; day: string; onOpen: () => void }) {
  const style = KIND_STYLES[item.kind]
  return (
    <button
      type="button"
      title={itemSummary(item)}
      onClick={onOpen}
      className="flex w-full flex-col gap-x-4 gap-y-1 px-4 py-2.5 text-left text-sm/5 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset sm:flex-row sm:items-center"
    >
      <span className="flex shrink-0 items-center gap-3">
        <span className="tabular-nums sm:w-32">
          {day} {item.time ? <span className="text-muted-foreground">{item.time}</span> : null}
        </span>
        <Badge variant="secondary" className={cn("sm:w-18", item.saved ? style.light : style.fill, style.text)}>
          {KIND_LABELS[item.kind]}
        </Badge>
        {item.compulsory ? <span className={cn("text-xs font-medium sm:hidden", style.text)}>Compulsory</span> : null}
      </span>
      <span className="flex w-full min-w-0 items-center gap-2 sm:w-auto sm:flex-1">
        {item.compulsory ? <span className={cn("shrink-0 text-xs font-medium max-sm:hidden", style.text)}>Compulsory</span> : null}
        <span className={cn("truncate", item.saved && "text-muted-foreground")}>{item.title}</span>
        {item.todo && item.about ? <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground max-sm:hidden">{item.about}</span> : null}
      </span>
    </button>
  )
}
