/**
 * FullCalendar's classic shadcn skin (https://fullcalendar.io/docs/shadcn),
 * trimmed to the month and week grids and set in our tokens.
 */
import FullCalendar, { type CalendarOptions } from '@fullcalendar/react'
import '@fullcalendar/react/skeleton.css'
import { cn } from '@/lib/utils'

/** Marks the "+N more" list, so a page can tell when it is open. */
export const popoverMarker = 'event-calendar-popover'

export const xxsTextClass = 'text-[0.6875rem]/[1.090909]'

const blockPointerResizerClass = 'absolute hidden group-hover:block'
const rowPointerResizerClass = `${blockPointerResizerClass} inset-y-0 w-2`
const columnPointerResizerClass = `${blockPointerResizerClass} inset-x-0 h-2`

const blockTouchResizerClass = 'absolute size-2 border border-(--fc-event-color) bg-background rounded-full'
const rowTouchResizerClass = `${blockTouchResizerClass} top-1/2 -mt-1`
const columnTouchResizerClass = `${blockTouchResizerClass} left-1/2 -ml-1`

export const getDayClass = (info: { isMajor: boolean, isToday: boolean, isDisabled: boolean }) => cn(
  'border',
  info.isMajor && 'border-foreground/20',
  info.isDisabled ? 'bg-foreground/3' :
    info.isToday && 'bg-muted/60',
)

/** The day's number in a month cell; today's is a dark pill. */
export const getDayNumberClass = (info: { isNarrow: boolean, isOther: boolean, isToday: boolean }) => cn(
  'mx-1 whitespace-nowrap',
  info.isNarrow
    ? `my-0.5 ${xxsTextClass}`
    : 'my-1 text-sm',
  'tabular-nums',
  info.isOther && 'text-muted-foreground',
  info.isToday && '-ms-0.5 rounded-full bg-foreground px-1.5 font-medium text-background',
)

const getSlotClass = (info: { isMinor: boolean }) => cn(
  'border',
  info.isMinor && 'border-dotted',
)

const dayRowCommonClasses: CalendarOptions = {

  /* Day Row > List-Item Event
  ----------------------------------------------------------------------------------------------- */

  listItemEventClass: (info) => cn(
    'mb-px p-px rounded-sm',
    info.isNarrow ? 'mx-px' : 'mx-0.5',
    info.isSelected
      ? ['bg-foreground/5', info.isDragging && 'shadow-sm']
      : 'hover:bg-foreground/5',
  ),
  listItemEventBeforeClass: (info) => cn(
    'border-4',
    info.isNarrow ? 'mx-px' : 'mx-1',
  ),
  listItemEventInnerClass: (info) => cn(
    'flex flex-row items-center py-px gap-0.5',
    info.isNarrow ? xxsTextClass : 'text-xs',
  ),
  listItemEventTimeClass: 'px-px whitespace-nowrap overflow-hidden shrink-1',
  listItemEventTitleClass: 'px-px font-bold whitespace-nowrap overflow-hidden shrink-100',

  /* Day Row > Row Event
  ----------------------------------------------------------------------------------------------- */

  rowEventClass: (info) => cn(
    info.isStart && ['rounded-s-sm', info.isNarrow ? 'ms-px' : 'ms-0.5'],
    info.isEnd && ['rounded-e-sm', info.isNarrow ? 'me-px' : 'me-0.5'],
  ),
  rowEventInnerClass: 'py-px gap-0.5',
  rowEventTimeClass: 'px-px',
  rowEventTitleClass: 'px-px',

  /* Day Row > More-Link
  ----------------------------------------------------------------------------------------------- */

  rowMoreLinkClass: (info) => cn(
    'mb-px border rounded-sm hover:bg-foreground/5',
    info.isNarrow
      ? 'mx-px border-transparent'
      : 'self-start mx-0.5 border-transparent',
  ),
  rowMoreLinkInnerClass: (info) => cn(
    'p-px',
    info.isNarrow ? xxsTextClass : 'text-xs',
  ),
}

export type EventCalendarViewProps =
  CalendarOptions &
  Required<Pick<CalendarOptions, 'popoverCloseContent'>> // ensure callers define icons

export function EventCalendarViews({
  views: userViews,
  ...restOptions
}: EventCalendarViewProps) {
  return (
    <FullCalendar

      /* Abstract Event
      ----------------------------------------------------------------------------------------- */

      eventColor='var(--primary)'
      eventContrastColor='var(--primary-foreground)'
      eventClass={(info) => cn(
        info.isSelected
          ? ['outline-3', info.isDragging ? 'shadow-lg' : 'shadow-md']
          : 'focus-visible:outline-3',
        'outline-ring/50',
      )}

      /* Background Event
      ----------------------------------------------------------------------------------------- */

      backgroundEventColor='var(--chart-3)'
      backgroundEventClass='not-print:bg-[color-mix(in_oklab,var(--fc-event-color)_10%,transparent)] print:border-1 print:border-(--fc-event-color)'
      backgroundEventTitleClass={(info) => cn(
        'opacity-50 italic',
        info.isNarrow
          ? `p-0.5 ${xxsTextClass}`
          : 'p-1.5 text-xs',
      )}

      /* List-Item Event
      ----------------------------------------------------------------------------------------- */

      listItemEventClass='items-center'
      listItemEventBeforeClass='border-(--fc-event-color) rounded-full'

      /* Block Event
      ----------------------------------------------------------------------------------------- */

      blockEventClass={(info) => cn(
        'group relative border-transparent print:border-(--fc-event-color) bg-(--fc-event-color) print:bg-white',
        (info.isDragging && !info.isSelected) && 'opacity-75',
      )}
      blockEventInnerClass='text-(--fc-event-contrast-color) print:text-black'
      blockEventTimeClass={(info) => cn('whitespace-nowrap overflow-hidden', info.isShort ? 'order-1 shrink-100' : 'shrink-1')}
      blockEventTitleClass={(info) => cn('whitespace-nowrap overflow-hidden', info.isShort ? 'shrink-1' : 'shrink-100')}

      /* Row Event
      ----------------------------------------------------------------------------------------- */

      rowEventClass={(info) => cn(
        'mb-px border-y',
        info.isStart && 'border-s',
        info.isEnd && 'border-e',
      )}
      rowEventBeforeClass={(info) => cn(
        info.isStartResizable && [
          info.isSelected ? rowTouchResizerClass : rowPointerResizerClass,
          '-start-1',
        ]
      )}
      rowEventAfterClass={(info) => cn(
        info.isEndResizable && [
          info.isSelected ? rowTouchResizerClass : rowPointerResizerClass,
          '-end-1',
        ]
      )}
      rowEventInnerClass={(info) => cn(
        'flex flex-row items-center',
        info.isNarrow ? xxsTextClass : 'text-xs',
      )}
      rowEventTimeClass='font-bold'

      /* Column Event
      ----------------------------------------------------------------------------------------- */

      columnEventClass={(info) => cn(
        'border-x ring ring-background',
        info.isStart && 'border-t rounded-t-sm',
        info.isEnd && 'mb-px border-b rounded-b-sm',
      )}
      columnEventBeforeClass={(info) => cn(
        info.isStartResizable && [
          info.isSelected ? columnTouchResizerClass : columnPointerResizerClass,
          '-top-1',
        ]
      )}
      columnEventAfterClass={(info) => cn(
        info.isEndResizable && [
          info.isSelected ? columnTouchResizerClass : columnPointerResizerClass,
          '-bottom-1',
        ]
      )}
      columnEventInnerClass={(info) => cn(
        'flex',
        info.isShort
          ? 'p-0.5 flex-row items-center gap-1'
          : 'px-0.5 flex-col',
      )}
      columnEventTimeClass={(info) => cn(
        !info.isShort && 'pt-0.5',
        xxsTextClass,
      )}
      columnEventTitleClass={(info) => cn(
        !info.isShort && 'py-0.5',
        (info.isShort || info.isNarrow) ? xxsTextClass : 'text-xs',
      )}

      /* More-Link
      ----------------------------------------------------------------------------------------- */

      moreLinkClass="focus-visible:outline-3 outline-ring/50"
      moreLinkInnerClass='whitespace-nowrap overflow-hidden'
      columnMoreLinkClass="group mb-px flex flex-col items-end justify-end rounded-sm"
      columnMoreLinkInnerClass={(info) => cn(
        // A label in the corner: the strip itself stays clear, so the item under it can be read.
        'rounded-sm px-1 py-0.5 bg-[color-mix(in_oklab,var(--foreground)_10%,var(--background))] group-hover:bg-[color-mix(in_oklab,var(--foreground)_16%,var(--background))] print:bg-white',
        info.isNarrow ? xxsTextClass : 'text-xs',
      )}

      /* Day Header
      ----------------------------------------------------------------------------------------- */

      dayHeaderAlign={(info) => info.inPopover ? 'start' : 'center'}
      dayHeaderClass={(info) => cn(
        'justify-center',
        info.isDisabled && 'bg-foreground/3',
        info.inPopover
          ? 'border-b'
          : ['border', info.isMajor && 'border-foreground/20'],
      )}
      dayHeaderInnerClass={(info) => cn(
        'mx-1 my-0.5 flex flex-col',
        info.inPopover ? 'px-1 py-1 text-sm font-medium' : ['text-muted-foreground', info.isNarrow ? xxsTextClass : 'text-xs font-medium'],
      )}
      dayHeaderDividerClass='border-b'

      /* Day Cell
      ----------------------------------------------------------------------------------------- */

      dayCellClass={getDayClass}
      dayCellTopClass={(info) => cn(
        info.isNarrow ? 'min-h-px' : 'min-h-0.5',
        'flex flex-row',
      )}
      dayCellTopInnerClass={getDayNumberClass}
      dayCellInnerClass={(info) => cn(info.inPopover && 'p-2')}

      /* Popover
      ----------------------------------------------------------------------------------------- */

      popoverClass={`${popoverMarker} border rounded-lg overflow-hidden shadow-lg m-1 bg-popover text-popover-foreground z-40 pointer-events-auto w-64`}
      popoverCloseClass="group absolute top-1 end-1 rounded-sm p-0.5 cursor-pointer focus-visible:outline-3 outline-ring/50"

      /* Lane
      ----------------------------------------------------------------------------------------- */

      dayLaneClass={getDayClass}
      dayLaneInnerClass={(info) => (
        info.isStack
          ? 'm-1'
          : info.isNarrow ? 'mx-px' : 'ms-0.5 me-[2.5%]'
      )}
      slotLaneClass={getSlotClass}

      /* Misc Table
      ----------------------------------------------------------------------------------------- */

      tableHeaderClass='bg-background'
      fillerClass='border opacity-50'
      dayHeaderRowClass='border'
      dayRowClass='border'
      slotHeaderRowClass='border'
      slotHeaderClass={getSlotClass}

      /* Misc Content
      ----------------------------------------------------------------------------------------- */

      navLinkClass="hover:underline focus-visible:outline-3 -outline-offset-3 outline-ring/50"
      inlineWeekNumberClass={(info) => cn(
        'absolute top-0 start-0 rounded-ee-sm p-0.5 text-center text-muted-foreground bg-foreground/5',
        info.isNarrow ? xxsTextClass : 'text-sm',
      )}
      nonBusinessHoursClass='bg-foreground/3'
      highlightClass='bg-chart-1/20'

      /* View-Specific Options
      ----------------------------------------------------------------------------------------- */

      views={{
        ...userViews,
        dayGrid: {
          ...dayRowCommonClasses,
          dayCellBottomClass: 'min-h-px',
          ...userViews?.dayGrid,
        },
        timeGrid: {
          ...dayRowCommonClasses,
          dayCellBottomClass: 'min-h-3',

          /* TimeGrid > Week Number Header
          ------------------------------------------------------------------------------------- */

          weekNumberHeaderClass: 'items-center justify-end',
          weekNumberHeaderInnerClass: (info) => cn(
            'mx-1 my-0.5',
            info.isNarrow ? xxsTextClass : 'text-sm',
          ),

          /* TimeGrid > All-Day Header
          ------------------------------------------------------------------------------------- */

          allDayHeaderClass: 'items-center justify-end',
          allDayHeaderInnerClass: (info) => cn(
            'mx-1 my-2 text-end',
            'text-muted-foreground', info.isNarrow ? xxsTextClass : 'text-xs',
          ),
          allDayDividerClass: 'border-y pb-0.5 bg-foreground/5',

          /* TimeGrid > Slot Header
          ------------------------------------------------------------------------------------- */

          slotHeaderClass: 'justify-end',
          slotHeaderInnerClass: (info) => cn(
            'mx-1 my-0.5',
            'text-muted-foreground', info.isNarrow ? xxsTextClass : 'text-xs',
          ),
          slotHeaderDividerClass: 'border-e',

          /* TimeGrid > Now-Indicator
          ------------------------------------------------------------------------------------- */

          nowIndicatorHeaderClass: "start-0 -mt-[5px] border-y-[5px] border-y-transparent border-s-[6px] border-s-destructive",
          nowIndicatorLineClass: 'border-t border-destructive',

          ...userViews?.timeGrid,
        },
      }}

      {...restOptions}
    />
  )
}
