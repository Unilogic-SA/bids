"use client"
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ComponentProps, type TouchEvent } from "react"
import type { DayButton } from "react-day-picker"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { byDay, daySummary, KIND_NAMES, type CalendarItem } from "@/lib/calendar/items"
import { monthStart, stepMonth } from "@/lib/calendar/range"
import { shortTitle } from "@/lib/calendar/short-title"
import { dayString, parseDay } from "@/lib/dates"
import { prefersReducedMotion } from "@/lib/reduced-motion"
import { publicHoliday } from "@/lib/sa-holidays"
import { cn } from "@/lib/utils"
import { KIND_STYLES } from "./kinds"

type Month = { days: Map<string, CalendarItem[]>; today: string; onOpen: (item: CalendarItem) => void }
const MonthContext = createContext<Month>({ days: new Map(), today: "", onOpen: () => {} })

/** How many names fit in a day, and how many dots on a phone, before the rest become "+N". */
const NAMES = 4
const DOTS = 4
/** A swipe is mostly sideways, at least this far, and starts clear of the edges iOS uses to go back. */
const SWIPE = 48
const EDGE = 24

// Kept outside the component so the days aren't built again on every render.
const COMPONENTS = { DayButton: MonthDay }
const CLASSES = {
  months: "block",
  month: "w-full",
  month_caption: "sr-only",
  // Blocks, not table cells, so a long name can't widen its day.
  month_grid: "block w-full [&>thead]:block",
  weeks: "block",
  weekdays: "flex @xl/month:border-b",
  weekday: "flex-1 py-2 text-xs font-medium text-muted-foreground select-none",
  week: "flex w-full @xl/month:not-last:border-b",
  day: "relative h-12 min-w-0 flex-1 p-0 text-center select-none @xl/month:h-32 @xl/month:not-last:border-r",
  // Drawn by MonthDay.
  today: "",
  outside: ""
}
const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "short" })
const FORMATTERS = { formatWeekdayName: (date: Date) => weekday.format(date) }

/**
 * A month to look over and pick a day from: names in the days where they fit,
 * dots where they don't. Arrow keys move between days and Page Up and Page Down
 * between months; a sideways swipe does too.
 */
export function CalendarMonth({ day, today, items, onDay, onOpen }: { day: string; today: string; items: CalendarItem[]; onDay: (day: string) => void; onOpen: (item: CalendarItem) => void }) {
  const month = useMemo(() => ({ days: byDay(items), today, onOpen }), [items, today, onOpen])
  const first = monthStart(day)
  // The address follows a moment after an arrow key leaves the month. Until it
  // does, the new month is shown from here, or the key's day would lose focus.
  const [ahead, setAhead] = useState<{ from: string; to: string } | null>(null)
  if (ahead && ahead.from !== first) setAhead(null)
  const root = useRef<HTMLDivElement>(null)
  // The new month comes in from the side it is on.
  const shown = useRef(first)
  useEffect(() => {
    if (shown.current === first) return
    const from = first > shown.current ? 16 : -16
    shown.current = first
    if (!prefersReducedMotion()) root.current?.querySelector("tbody")?.animate([{ opacity: 0, translate: `${from}px 0` }, { opacity: 1, translate: "0 0" }], { duration: 200, easing: "cubic-bezier(0.32, 0.72, 0, 1)" })
  }, [first])
  const start = useRef<{ x: number; y: number } | null>(null)
  function touchStart({ touches }: TouchEvent) {
    const { clientX: x, clientY: y } = touches[0]
    start.current = touches.length === 1 && x > EDGE && x < window.innerWidth - EDGE ? { x, y } : null
  }
  function touchEnd({ changedTouches }: TouchEvent) {
    if (!start.current) return
    const x = changedTouches[0].clientX - start.current.x
    const y = changedTouches[0].clientY - start.current.y
    start.current = null
    if (Math.abs(x) >= SWIPE && Math.abs(x) > Math.abs(y) * 1.5) onDay(stepMonth(day, x < 0 ? 1 : -1, today))
  }
  return (
    <MonthContext.Provider value={month}>
      <div ref={root} onTouchStart={touchStart} onTouchEnd={touchEnd} className="@container/month touch-pan-y touch-pinch-zoom overflow-hidden rounded-xl bg-card ring-1 ring-border">
        <Calendar
          mode="single"
          required
          hideNavigation
          weekStartsOn={1}
          month={parseDay(ahead?.from === first ? ahead.to : first)!}
          onMonthChange={(next) => {
            const to = dayString(next)
            setAhead({ from: first, to })
            onDay(monthStart(today) === to ? today : to)
          }}
          selected={parseDay(day)!}
          today={parseDay(today)!}
          onSelect={(date) => onDay(dayString(date))}
          components={COMPONENTS}
          formatters={FORMATTERS}
          className="w-full bg-transparent p-0 max-md:px-1 max-md:pb-1"
          classNames={CLASSES}
        />
      </div>
    </MonthContext.Provider>
  )
}

/** The whole day is one button that picks it. Names sit on top and open their bid, for a mouse; the chosen day lists the same items for everyone. */
function MonthDay({ day, modifiers, className, children, ...props }: ComponentProps<typeof DayButton>) {
  const { days, today, onOpen } = useContext(MonthContext)
  const ref = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (modifiers.focused) ref.current?.focus({ preventScroll: true })
  }, [modifiers.focused])
  const key = dayString(day.date)
  const items = days.get(key) ?? []
  const holiday = publicHoliday(key)
  // What has passed steps back, so the eye lands on today and after.
  const faded = !modifiers.outside && key < today && "opacity-60"
  // One left over is shown rather than counted.
  const names = items.length > NAMES ? NAMES - 1 : NAMES
  const dots = items.length > DOTS ? DOTS - 1 : DOTS
  return (
    <>
      <Button
        ref={ref}
        variant="ghost"
        {...props}
        aria-label={daySummary(key, items, today)}
        className={cn(
          "absolute inset-0 h-full w-full rounded-lg border-0 active:not-aria-[haspopup]:translate-y-0 focus-visible:z-10 focus-visible:ring-inset pointer-coarse:after:inset-0 @xl/month:rounded-none",
          holiday && "bg-muted/60",
          modifiers.selected && "@xl/month:bg-primary/5 @xl/month:hover:bg-primary/5 dark:@xl/month:bg-primary/20",
          className
        )}
      />
      <span className="pointer-events-none relative flex h-full min-w-0 flex-col items-center gap-0.5 pt-1 @xl/month:items-stretch @xl/month:gap-1 @xl/month:p-1.5">
        <span aria-hidden="true" className="flex min-w-0 items-center gap-1.5">
          <span
            className={cn(
              "flex size-7 shrink-0 items-center justify-center rounded-full text-sm tabular-nums @xl/month:size-6 @xl/month:text-xs",
              (modifiers.outside || key < today) && "text-muted-foreground",
              modifiers.outside && "opacity-50",
              modifiers.today && "font-semibold text-primary ring-1 ring-primary ring-inset",
              modifiers.selected && "bg-primary font-semibold text-primary-foreground!"
            )}
          >
            {children}
          </span>
          {holiday ? <span className="hidden min-w-0 text-left text-[0.625rem]/3 hyphens-auto text-muted-foreground @xl/month:line-clamp-2">{holiday}</span> : null}
        </span>
        {items.length ? (
          <span aria-hidden="true" className={cn("flex h-2 items-center gap-0.5 @xl/month:hidden", modifiers.outside && "opacity-50")}>
            {items.slice(0, dots).map((item) => (
              <span key={item.id} className={cn("size-1.5 rounded-full", KIND_STYLES[item.kind].dot, faded)} />
            ))}
            {items.length > dots ? <span className="text-[0.625rem] leading-none font-medium text-muted-foreground tabular-nums">+{items.length - dots}</span> : null}
          </span>
        ) : null}
        <span className={cn("hidden min-w-0 flex-col gap-0.5 text-left text-xs/4 @xl/month:flex", modifiers.outside && "opacity-60")}>
          {items.slice(0, names).map((item) => (
            <button key={item.id} type="button" tabIndex={-1} title={`${KIND_NAMES[item.kind]}: ${item.title}`} onClick={() => onOpen(item)} className={cn("pointer-events-auto cursor-pointer rounded-sm px-1.5 py-0.5 text-left hover:ring-1 hover:ring-border", items.length > 2 ? "truncate" : "line-clamp-2 wrap-anywhere", KIND_STYLES[item.kind].fill, faded)}>
              {shortTitle(item.title)}
            </button>
          ))}
          {items.length > names ? <span aria-hidden="true" className="px-1.5 text-muted-foreground">+{items.length - names} more</span> : null}
        </span>
      </span>
    </>
  )
}
