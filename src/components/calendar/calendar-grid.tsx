"use client"
import { useEffect, useMemo } from "react"
import { useCalendarController, type EventInput } from "@fullcalendar/react"
import dayGridPlugin from "@fullcalendar/react/daygrid"
import interactionPlugin from "@fullcalendar/react/interaction"
import { EventCalendarCloseIcon } from "@/components/event-calendar-icons"
import { EventCalendarViews } from "@/components/ui/event-calendar-views"
import { itemSummary, type CalendarItem } from "@/lib/calendar/items"
import { SAST_TIME_ZONE } from "@/lib/sast-date"
import { cn } from "@/lib/utils"
import { KIND_STYLES } from "./kinds"

const PLUGINS = [dayGridPlugin, interactionPlugin]
const itemOf = (event: { extendedProps: Record<string, unknown> }) => event.extendedProps.item as CalendarItem

/** The month, drawn by FullCalendar. Loaded only here and only in the browser; it decides nothing about dates. */
export default function CalendarGrid({ day, items, onOpen }: { day: string; items: CalendarItem[]; onOpen: (item: CalendarItem) => void }) {
  const controller = useCalendarController()
  const month = day.slice(0, 7)
  useEffect(() => {
    if (controller.view) controller.gotoDate(`${month}-01`)
    // The controller is a new object on each render; only a new month moves it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month])
  const events = useMemo(() => items.map((item): EventInput => ({ id: item.id, title: item.title, start: item.at, allDay: false, extendedProps: { item } })), [items])
  return (
    <EventCalendarViews
      controller={controller}
      plugins={PLUGINS}
      className="overflow-hidden rounded-xl bg-card ring-1 ring-border"
      initialView="dayGridMonth"
      initialDate={`${month}-01`}
      // Always South African time, whatever the device is set to.
      timeZone={SAST_TIME_ZONE}
      locale="en-ZA"
      firstDay={1}
      height="auto"
      fixedWeekCount={false}
      events={events}
      eventDisplay="block"
      eventOrder={["start", "title"]}
      displayEventEnd={false}
      // Tender dates are the buyer's: nothing here can be dragged or resized.
      editable={false}
      eventInteractive
      eventClick={({ event }) => onOpen(itemOf(event))}
      dayMaxEvents={4}
      popoverCloseContent={() => <EventCalendarCloseIcon />}
      dayCellInnerClass={({ inPopover }) => (inPopover ? "p-2" : "min-h-16 md:min-h-24")}
      blockEventClass={({ event }) => {
        const item = itemOf(event)
        const style = KIND_STYLES[item.kind]
        return cn("group relative cursor-pointer border-transparent hover:ring-1 hover:ring-border", item.saved ? style.light : style.fill)
      }}
      blockEventInnerClass=""
      rowEventInnerClass="min-w-0"
      eventContent={({ event }) => <MonthItem item={itemOf(event)} />}
    />
  )
}

/** Laid out by its own width: a phone's narrow day shows the time only, and the "+N more" list shows all of it. */
function MonthItem({ item }: { item: CalendarItem }) {
  const { text } = KIND_STYLES[item.kind]
  return (
    <div title={itemSummary(item)} className="@container min-w-0 px-1 py-0.5 text-[0.6875rem]/4 md:px-1.5 md:text-xs/4">
      <span className="sr-only">{itemSummary(item)}</span>
      <div aria-hidden="true" className="flex min-w-0 gap-1">
        <span className={cn("shrink-0 font-medium tabular-nums", text)}>{item.time}</span>
        <span className={cn("hidden truncate @min-[4.5rem]:block", item.saved && "text-muted-foreground")}>{item.title}</span>
      </div>
      {item.compulsory ? (
        <div aria-hidden="true" className={cn("hidden truncate text-[0.6875rem]/4 @min-[4.5rem]:block", text)}>
          {["Compulsory", item.venue].filter(Boolean).join(" · ")}
        </div>
      ) : null}
    </div>
  )
}
