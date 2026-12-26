"use client"

import { useState, type ComponentProps } from "react"
import dynamic from "next/dynamic"
import { IconCalendarEvent } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Skeleton } from "@/components/ui/skeleton"
import { formatQuoteDate, todayInSouthAfrica } from "@/lib/quotes/presentation"
import { cn } from "@/lib/utils"

// The calendar is fetched when someone reaches for a date, and keeps its space while it loads.
const loadCalendar = () => import("@/components/date-calendar")
export const DateCalendar = dynamic(loadCalendar, { ssr: false, loading: () => <Skeleton className="h-64 w-full pointer-coarse:h-71" /> })
export const preloadCalendar = { onPointerEnter: () => void loadCalendar(), onFocus: () => void loadCalendar() }

/** A date field that reads "12 Dec 2026" and opens a calendar. */
export function DateInput({
  value,
  min,
  max,
  required = false,
  placeholder = "Pick a date",
  onValueChange,
  className,
  ...props
}: Omit<ComponentProps<typeof Button>, "value" | "onChange" | "children" | "variant" | "size" | "asChild"> & {
  /** YYYY-MM-DD, or "" for no date. */
  value: string
  min?: string
  max?: string
  /** A required date has no Clear button. */
  required?: boolean
  placeholder?: string
  onValueChange: (value: string) => void
}) {
  const [open, setOpen] = useState(false)
  const today = todayInSouthAfrica()
  const pick = (day: string) => {
    setOpen(false)
    if (day !== value) onValueChange(day)
  }
  const label = formatQuoteDate(value)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          data-field-trigger=""
          {...preloadCalendar}
          {...props}
          className={cn(
            "w-full min-w-0 cursor-pointer justify-between border-input bg-transparent text-base font-normal hover:bg-transparent aria-expanded:bg-transparent md:text-sm",
            !label && "text-muted-foreground hover:text-muted-foreground aria-expanded:text-muted-foreground",
            className
          )}
        >
          <span className="truncate tabular-nums">{label || placeholder}</span>
          <IconCalendarEvent className="text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent data-calendar-popup="" align="start" className="max-h-(--radix-popover-content-available-height) w-64 overflow-y-auto overscroll-contain pointer-coarse:w-72">
        <DateCalendar value={value} min={min} max={max} onPick={pick} />
        <div className="flex justify-between gap-2 border-t pt-2">
          <Button type="button" size="sm" variant="ghost" disabled={Boolean((min && today < min) || (max && today > max))} onClick={() => pick(today)}>
            Today
          </Button>
          {value && !required ? (
            <Button type="button" size="sm" variant="ghost" className="text-muted-foreground" onClick={() => pick("")}>
              Clear
            </Button>
          ) : null}
        </div>
      </PopoverContent>
    </Popover>
  )
}

const join = (day: string, time: string) => (day && time ? `${day}T${time}` : "")

/** A date and a time, as YYYY-MM-DDTHH:mm. Gives "" until both are filled in. */
export function DateTimeInput({ id, value, disabled, max, onValueChange }: { id: string; value: string; disabled?: boolean; max?: string; onValueChange: (value: string) => void }) {
  // What was chosen so far, kept here while the other half is still empty.
  const [draft, setDraft] = useState({ day: "", time: "" })
  const { day, time } = value ? { day: value.slice(0, 10), time: value.slice(11, 16) } : draft
  const change = (next: { day: string; time: string }) => {
    setDraft(next)
    onValueChange(join(next.day, next.time))
  }
  return (
    <div className="flex gap-2">
      <DateInput id={id} required disabled={disabled} max={max} value={day} onValueChange={(next) => change({ day: next, time })} className="flex-1" />
      <Input
        type="time"
        aria-label="Time"
        disabled={disabled}
        value={time}
        onChange={(event) => change({ day, time: event.target.value })}
        className="w-28 shrink-0 appearance-none tabular-nums [&::-webkit-calendar-picker-indicator]:hidden"
      />
    </div>
  )
}
