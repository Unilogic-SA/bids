"use client"

import { Calendar } from "@/components/ui/calendar"
import { dayString, parseDay } from "@/lib/dates"
import { todayInSouthAfrica } from "@/lib/quotes/presentation"

/** One month to pick a day from. Loaded by date-input.tsx, when it is first needed. */
export default function DateCalendar({ value, min, max, onPick }: { value: string; min?: string; max?: string; onPick: (day: string) => void }) {
  const selected = parseDay(value) ?? undefined
  const today = parseDay(todayInSouthAfrica()) ?? undefined
  const first = parseDay(min) ?? undefined
  const last = parseDay(max) ?? undefined
  return (
    <Calendar
      autoFocus
      mode="single"
      // Picking the chosen day again keeps it and closes; clearing has its own button.
      required
      fixedWeeks
      weekStartsOn={1}
      today={today}
      selected={selected}
      defaultMonth={selected ?? (first && today && first > today ? first : today)}
      startMonth={first}
      endMonth={last}
      disabled={[...(first ? [{ before: first }] : []), ...(last ? [{ after: last }] : [])]}
      onSelect={(date) => onPick(dayString(date))}
      className="w-full p-0 [--cell-size:--spacing(8)] pointer-coarse:[--cell-size:--spacing(9)]"
      classNames={{ root: "w-full", week: "mt-1 flex w-full" }}
    />
  )
}
