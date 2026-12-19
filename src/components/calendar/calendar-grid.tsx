"use client"
import { useEffect, useMemo, useRef } from "react"
import { useCalendarController, type EventInput } from "@fullcalendar/react"
import dayGridPlugin from "@fullcalendar/react/daygrid"
import interactionPlugin from "@fullcalendar/react/interaction"
import timeGridPlugin from "@fullcalendar/react/timegrid"
import { EventCalendarCloseIcon } from "@/components/event-calendar-icons"
import { EventCalendarViews, getDayClass, getDayNumberClass, popoverMarker, xxsTextClass } from "@/components/ui/event-calendar-views"
import { isLate, itemSummary, weekHours, type CalendarItem } from "@/lib/calendar/items"
import { monthStart, weekStart } from "@/lib/calendar/range"
import { publicHoliday } from "@/lib/sa-holidays"
import { getSastDateKey, SAST_TIME_ZONE } from "@/lib/sast-date"
import { addDays } from "@/lib/workspace/todo-dates"
import { cn } from "@/lib/utils"
import { KIND_STYLES } from "./kinds"
import { TodoPerson, TodoTick } from "./todo-parts"

const PLUGINS = [dayGridPlugin, timeGridPlugin, interactionPlugin]
const FC_VIEWS = { month: "dayGridMonth", week: "timeGridWeek" } as const
const hour = (value: number) => `${String(value).padStart(2, "0")}:00:00`
const itemOf = (event: { extendedProps: Record<string, unknown> }) => event.extendedProps.item as CalendarItem

/** An hour on the week's grid, cut short at midnight so it never runs into the next day. */
function eventOf(item: CalendarItem, order: number): EventInput {
  const base = { id: item.id, title: item.title, extendedProps: { item, order }, startEditable: Boolean(item.todo) }
  if (!item.at) return { ...base, start: item.day, allDay: true }
  const end = Math.min(Date.parse(item.at) + 3_600_000, Date.parse(`${addDays(item.day, 1)}T00:00:00+02:00`))
  return { ...base, start: item.at, end: new Date(end).toISOString(), allDay: false }
}

/** The month and the week, drawn by FullCalendar. Loaded only here and only in the browser; it decides nothing about dates. */
export default function CalendarGrid({
  view,
  day,
  today,
  items,
  holidays,
  narrow,
  onOpen,
  onDone,
  onMove,
  onAdd
}: {
  view: "month" | "week"
  day: string
  today: string
  items: CalendarItem[]
  holidays: boolean
  /** A phone: a week's columns are too thin for two dates side by side. */
  narrow: boolean
  onOpen: (item: CalendarItem) => void
  onDone: (item: CalendarItem, done: boolean) => void
  onMove: (item: CalendarItem, day: string) => void
  onAdd: (day: string) => void
}) {
  const controller = useCalendarController()
  const start = view === "month" ? monthStart(day) : weekStart(day)
  const shown = useRef(`${view} ${start}`)
  useEffect(() => {
    // The calendar opens on the right days by itself; this is for moving after that.
    if (shown.current === `${view} ${start}` || !controller.view) return
    shown.current = `${view} ${start}`
    controller.gotoDate(start)
    controller.changeView(FC_VIEWS[view])
    // The controller is a new object on each render; only new days or another view move it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, start])
  // Pressing anywhere closes the "+N more" list, so the click that follows must do only that.
  const closingList = useRef(false)
  const events = useMemo(() => items.map(eventOf), [items])
  const hours = useMemo(() => weekHours(items), [items])
  const holidayOn = (date: Date) => (holidays ? publicHoliday(getSastDateKey(date)!) : null)
  const dayClass = (info: Parameters<typeof getDayClass>[0] & { date: Date }) => cn(getDayClass(info), holidayOn(info.date) && KIND_STYLES.holiday.fill)
  return (
    <div onPointerDownCapture={() => (closingList.current = Boolean(document.querySelector(`.${popoverMarker}`)))}>
      <EventCalendarViews
        controller={controller}
        plugins={PLUGINS}
        className="overflow-hidden rounded-xl bg-card ring-1 ring-border"
        initialView={FC_VIEWS[view]}
        initialDate={start}
        // Always South African time, whatever the device is set to.
        timeZone={SAST_TIME_ZONE}
        locale="en-ZA"
        firstDay={1}
        height="auto"
        fixedWeekCount={false}
        events={events}
        eventDisplay="block"
        eventOrder="order"
        displayEventEnd={false}
        // Tender dates are the buyer's: only a to-do can be dragged, and only to another day.
        editable={false}
        eventAllow={(span, event) => span.allDay && Boolean(event && itemOf(event).todo)}
        eventDrop={({ event, revert }) => {
          const to = event.startStr.slice(0, 10)
          // The page moves it, and moves it back if it can't be saved.
          revert()
          onMove(itemOf(event), to)
        }}
        dateClick={({ date }) => {
          if (!closingList.current) onAdd(getSastDateKey(date)!)
        }}
        eventInteractive
        eventClick={({ event, jsEvent }) => {
          if (!(jsEvent.target as Element).closest("[data-todo-tick]")) onOpen(itemOf(event))
        }}
        dayMaxEvents={view === "month" ? 4 : 6}
        popoverCloseContent={() => <EventCalendarCloseIcon />}
        slotMinTime={hour(hours.from)}
        slotMaxTime={hour(hours.to)}
        slotDuration="01:00:00"
        slotHeaderFormat={{ hour: "2-digit", minute: "2-digit", hour12: false }}
        slotMinHeight={52}
        slotEventOverlap={false}
        // Many tenders close at 11:00; past this they go behind "+N more".
        eventMaxStack={narrow ? 1 : 2}
        dayCellClass={dayClass}
        dayLaneClass={dayClass}
        dayCellInnerClass={({ inPopover }) => (inPopover ? "p-2" : view === "month" && "min-h-16 md:min-h-24")}
        dayCellTopInnerClass={(info) => (view === "month" && holidayOn(info.date) ? "flex min-w-0 flex-1 items-center max-md:flex-wrap" : getDayNumberClass(info))}
        dayCellTopContent={(info) => {
          const holiday = view === "month" ? holidayOn(info.date) : null
          if (!holiday) return info.text
          return (
            <>
              <span className={getDayNumberClass(info)}>{info.text}</span>
              <HolidayName className={cn("max-md:w-full max-md:pb-0.5", KIND_STYLES.holiday.text)}>{holiday}</HolidayName>
            </>
          )
        }}
        dayHeaderInnerClass={(info) =>
          info.inPopover ? "mx-1 my-0.5 px-1 py-1 text-sm font-medium" : cn("my-0.5 text-muted-foreground", info.isNarrow ? xxsTextClass : "text-xs font-medium", view === "week" && "w-full min-w-0")
        }
        dayHeaderContent={(info) => {
          if (info.inPopover || view === "month") return info.text
          const holiday = holidayOn(info.date)
          return (
            <span className="flex w-full min-w-0 flex-col items-center py-1">
              <span>{info.weekdayText}</span>
              <span className={cn("text-sm text-foreground tabular-nums", info.isToday && "rounded-full bg-foreground px-1.5 text-background")}>{info.dayNumberText}</span>
              {holiday ? <HolidayName className="max-w-full text-center">{holiday}</HolidayName> : null}
            </span>
          )
        }}
        blockEventClass={({ event }) => {
          const item = itemOf(event)
          const style = KIND_STYLES[item.kind]
          return cn("group relative cursor-pointer border-transparent select-none hover:ring-1 hover:ring-border", item.saved ? style.light : style.fill)
        }}
        blockEventInnerClass=""
        rowEventInnerClass="min-w-0"
        columnEventInnerClass="min-w-0 h-full overflow-hidden"
        eventContent={({ event }) => {
          const item = itemOf(event)
          if (item.todo) return <MonthTodo item={item} late={isLate(item, today)} onDone={(done) => onDone(item, done)} />
          return view === "week" && item.at ? <WeekItem item={item} /> : <MonthItem item={item} />
        }}
      />
    </div>
  )
}

const HolidayName = ({ className, children }: { className?: string; children: string }) => (
  <span title={`${children}, public holiday`} className={cn("line-clamp-3 min-w-0 px-px whitespace-normal text-[0.5625rem]/3 font-normal tracking-tight break-words hyphens-auto md:line-clamp-2 md:text-[0.625rem]/3 md:tracking-normal", className)}>
    {children}
  </span>
)

/** One hour tall, so there is room for the title under its time. */
function WeekItem({ item }: { item: CalendarItem }) {
  const { text } = KIND_STYLES[item.kind]
  return (
    <div title={itemSummary(item)} className="@container h-full min-w-0 py-0.5 text-[0.625rem]/4 md:text-[0.6875rem]/4">
      <span className="sr-only">{itemSummary(item)}</span>
      <div aria-hidden="true" className="px-0.5 @min-[4.5rem]:px-1.5">
        <div className={cn("overflow-hidden whitespace-nowrap font-medium tabular-nums", text)}>
          {item.time}
          {item.compulsory ? <span className="@max-[6rem]:hidden"> · Compulsory</span> : null}
        </div>
        <div className={cn("line-clamp-2 break-words", item.saved && "text-muted-foreground")}>{item.title}</div>
      </div>
    </div>
  )
}

/** Laid out by its own width: a phone's narrow day shows the time only, and the "+N more" list shows all of it. */
function MonthItem({ item }: { item: CalendarItem }) {
  const { text } = KIND_STYLES[item.kind]
  return (
    <div title={itemSummary(item)} className="@container min-w-0 px-1 py-0.5 text-[0.6875rem]/4 md:px-1.5 md:text-xs/4">
      <span className="sr-only">{itemSummary(item)}</span>
      <div aria-hidden="true" className="flex min-w-0 gap-1">
        {item.time ? <span className={cn("shrink-0 font-medium tabular-nums", text)}>{item.time}</span> : null}
        <span className={cn("truncate", item.time && "hidden @min-[4.5rem]:block", item.saved && "text-muted-foreground")}>{item.title}</span>
      </div>
      {item.compulsory ? (
        <div aria-hidden="true" className={cn("hidden truncate text-[0.6875rem]/4 @min-[4.5rem]:block", text)}>
          {["Compulsory", item.venue].filter(Boolean).join(" · ")}
        </div>
      ) : null}
    </div>
  )
}

function MonthTodo({ item, late, onDone }: { item: CalendarItem; late: boolean; onDone: (done: boolean) => void }) {
  return (
    <div title={itemSummary(item)} className="@container min-w-0 px-1 py-0.5 text-[0.6875rem]/4 md:px-1.5 md:text-xs/4">
      <div className="flex min-w-0 items-center gap-1.5">
        {/* Too small to hit in a phone's narrow day; the "+N more" list and the agenda have it. */}
        <TodoTick item={item} onDone={onDone} className="hidden size-3.5 bg-card after:-inset-1 @min-[4.5rem]:flex" />
        <span className="sr-only">{late ? "Overdue to-do" : "To-do"}</span>
        <span className={cn("min-w-0 flex-1 truncate", late && "text-destructive", item.todo?.done && "text-muted-foreground line-through")}>{item.title}</span>
        <TodoPerson item={item} className="hidden size-4 @min-[4.5rem]:flex" fallbackClassName="bg-card text-[0.5rem]" />
      </div>
    </div>
  )
}
