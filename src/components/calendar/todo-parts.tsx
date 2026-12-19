"use client"
import type { KeyboardEvent } from "react"
import { UserAvatar } from "@/components/account/user-avatar"
import { Checkbox } from "@/components/ui/checkbox"
import { personOf } from "@/components/workspace/people-picker"
import { useBoard } from "@/components/workspace/workspace-board"
import type { CalendarItem } from "@/lib/calendar/items"

/** FullCalendar opens the item on Space and Enter; on the tick box Space has to tick. */
const keepKey = (event: KeyboardEvent) => event.stopPropagation()

/** Ticking finishes the to-do; it never opens the bid. */
export function TodoTick({ item, onDone, className }: { item: CalendarItem; onDone: (done: boolean) => void; className?: string }) {
  return <Checkbox data-todo-tick aria-label={`Complete ${item.title}`} checked={item.todo?.done} onCheckedChange={(checked) => onDone(checked === true)} onKeyDown={keepKey} className={className} />
}

export function TodoPerson({ item, className, fallbackClassName }: { item: CalendarItem; className: string; fallbackClassName?: string }) {
  const { members } = useBoard().roster
  if (!item.people[0]) return null
  const person = personOf(members, item.people[0])
  return <UserAvatar name={person.name} src={person.avatarUrl} title={person.name} label={`Assigned to ${person.name}`} className={className} fallbackClassName={fallbackClassName} />
}
