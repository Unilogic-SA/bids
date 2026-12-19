import type { ReactNode } from "react"
import { EventCalendarNextIcon, EventCalendarPrevIcon } from "@/components/event-calendar-icons"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"

/**
 * FullCalendar's shadcn toolbar, told what to show by the page instead of by
 * FullCalendar: the Agenda view is ours, so it has no FullCalendar to ask.
 */
export function EventCalendarToolbar<View extends string>({
  title,
  view,
  views,
  onView,
  onToday,
  onStep,
  children
}: {
  title: string
  view: View
  views: readonly { id: View; label: string }[]
  onView: (view: View) => void
  onToday: () => void
  onStep: (step: 1 | -1) => void
  children?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <div className="flex items-center gap-2">
        <Button type="button" variant="outline" onClick={onToday}>
          Today
        </Button>
        <div className="flex items-center">
          <Button type="button" variant="ghost" size="icon" aria-label="Earlier" onClick={() => onStep(-1)}>
            <EventCalendarPrevIcon />
          </Button>
          <Button type="button" variant="ghost" size="icon" aria-label="Later" onClick={() => onStep(1)}>
            <EventCalendarNextIcon />
          </Button>
        </div>
        <Tabs value={view} onValueChange={(value) => onView(value as View)}>
          <TabsList aria-label="Calendar view">
            {views.map((option) => (
              <TabsTrigger key={option.id} value={option.id} className="px-2.5">
                {option.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>
      <h2 aria-live="polite" className="font-heading text-base font-medium max-sm:order-first max-sm:flex-1">
        {title}
      </h2>
      {children}
    </div>
  )
}
