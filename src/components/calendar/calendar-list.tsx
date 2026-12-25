"use client"
import { useState } from "react"
import { IconPlus } from "@tabler/icons-react"
import { UserAvatar } from "@/components/account/user-avatar"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { personOf } from "@/components/workspace/people-picker"
import { useBoard } from "@/components/workspace/workspace-board"
import { isLate, kindLabel, listDays, type CalendarItem } from "@/lib/calendar/items"
import { dayHeading, listRange } from "@/lib/calendar/range"
import { publicHoliday } from "@/lib/sa-holidays"
import { addDays } from "@/lib/workspace/todo-dates"
import { cn } from "@/lib/utils"
import { KIND_STYLES } from "./kinds"

/** Overdue to-dos shown before the rest are folded away, so today itself stays in view. */
const LATE = 3

/** What is due from the chosen day on. The chosen day always shows; later days only when something is on them. */
export function CalendarList({ day, today, now, items, onOpen, onDone, onAdd }: { day: string; today: string; now: number; items: CalendarItem[]; onOpen: (item: CalendarItem) => void; onDone: (item: CalendarItem, done: boolean) => void; onAdd: () => void }) {
  const range = listRange(day)
  const days = listDays(items, range, today)
  const [allLate, setAllLate] = useState(false)
  const end = dayHeading(addDays(range.to, -1), today)
  return (
    <div className="divide-y rounded-xl bg-card ring-1 ring-border">
      {days.map((entry, index) => {
        const late = entry.items.filter((item) => item.todo && item.day < entry.day)
        const folded = allLate || late.length <= LATE + 1 ? 0 : late.length - LATE
        const shown = folded ? [...late.slice(0, LATE), ...entry.items.slice(late.length)] : entry.items
        const heading = dayHeading(entry.day, today)
        const holiday = publicHoliday(entry.day)
        return (
          <section key={entry.day} aria-labelledby={`due-${entry.day}`} className="px-4 py-3">
            <div className="flex min-h-7 items-center justify-between gap-3">
              <h2 id={`due-${entry.day}`} className="min-w-0 text-sm font-medium">
                {heading.name} <span className="font-normal text-muted-foreground">{heading.date}</span>
              </h2>
              {index === 0 ? (
                <Button type="button" variant="outline" size="sm" onClick={onAdd}>
                  <IconPlus data-icon="inline-start" />
                  New to-do
                </Button>
              ) : null}
            </div>
            {holiday ? <p className="text-xs text-muted-foreground">{holiday}, public holiday</p> : null}
            {shown.length ? (
              <ul className="mt-1">
                {shown.map((item, position) => (
                  <li key={item.id}>
                    <Row item={item} today={today} now={now} onOpen={() => onOpen(item)} onDone={(done) => onDone(item, done)} />
                    {folded && position === LATE - 1 ? (
                      <Button type="button" variant="link" size="sm" className="ml-13 px-0" onClick={() => setAllLate(true)}>
                        Show {folded} more overdue
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-sm text-muted-foreground">Nothing due</p>
            )}
          </section>
        )
      })}
      <p className="px-4 py-3 text-xs text-muted-foreground">Nothing more up to {end.date}</p>
    </div>
  )
}

/** The time, or a to-do's tick box, then what it is. Anywhere but the tick box opens the bid. */
function Row({ item, today, now, onOpen, onDone }: { item: CalendarItem; today: string; now: number; onOpen: () => void; onDone: (done: boolean) => void }) {
  const style = KIND_STYLES[isLate(item, today) ? "late" : item.kind]
  return (
    <div className="relative -mx-2 flex items-start gap-3 rounded-lg px-2 py-2 hover:bg-muted">
      <span className="flex w-10 shrink-0 text-sm/5 tabular-nums">
        {item.todo ? <Checkbox aria-label={`Done: ${item.title}`} checked={item.todo.done} onCheckedChange={(checked) => onDone(checked === true)} className="z-10 mt-0.5 bg-card pointer-coarse:mt-0 pointer-coarse:size-5" /> : item.time}
      </span>
      <span className="min-w-0 flex-1">
        <button
          type="button"
          onClick={onOpen}
          className={cn(
            "line-clamp-2 cursor-pointer text-left text-sm/5 wrap-anywhere outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-3 focus-visible:after:ring-ring/50",
            item.todo?.done && "text-muted-foreground line-through"
          )}
        >
          {item.title}
        </button>
        <span className="flex min-w-0 items-center gap-1.5 text-xs/5 text-muted-foreground">
          <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", style.dot)} />
          <span className={cn("shrink-0 font-medium", style.text)}>{kindLabel(item, today, now)}</span>
          {item.about ? <span className="truncate">{item.about}</span> : null}
        </span>
      </span>
      {item.todo ? <Person id={item.todo.assignee} /> : null}
    </div>
  )
}

/** Who a to-do is given to. Someone working alone has nobody to tell apart. */
function Person({ id }: { id: string | null }) {
  const { members } = useBoard().roster
  if (!id || !members || members.length < 2) return null
  const person = personOf(members, id)
  return <UserAvatar name={person.name} src={person.avatarUrl} title={person.name} label={`Assigned to ${person.name}`} className="size-6" fallbackClassName="text-[0.625rem]" />
}
