"use client"
import { useState, type ReactNode } from "react"
import { IconCalendarEvent, IconUserPlus } from "@tabler/icons-react"
import { DateCalendar, preloadCalendar } from "@/components/date-input"
import { UserAvatar } from "@/components/account/user-avatar"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { todoStatus, type TodoStatus } from "@/lib/workspace/statuses"
import { addDays, dayBeforeClosing, dueAfterClosing, dueLabel, isOverdue, sastToday } from "@/lib/workspace/todo-dates"
import type { Todo } from "@/lib/workspace/todos"
import { cn } from "@/lib/utils"
import { PeoplePicker, personOf } from "./people-picker"
import { StatusButton, StatusMenu } from "./status-menu"
import { useBoard } from "./workspace-board"

// The status, person and date of one to-do, as edited in a bid and in the
// to-dos table. `named` spells the value out where a column has room for it.

type Fields = Pick<Todo, "label" | "status" | "completed_at" | "assignee_id" | "due_on">

export function TodoStatusField({ item, disabled, onChange, className }: { item: Fields; disabled?: boolean; onChange: (status: TodoStatus) => void; className?: string }) {
  const current = todoStatus(item, useBoard().statuses.todo.statuses)
  return (
    <StatusMenu
      kind="todo"
      current={current.id}
      onPick={onChange}
      trigger={<StatusButton look={current} disabled={disabled} data-workspace-control aria-label={`Status of ${item.label || "this to-do"}: ${current.label}. Change`} className={className} />}
    />
  )
}

/** Who does this to-do: one person, or no one. */
export function TodoAssigneeField({ item, named = false, disabled, onChange, align }: { item: Fields; named?: boolean; disabled?: boolean; onChange: (assigneeId: string | null) => void; align?: "start" | "end" }) {
  const { members } = useBoard().roster
  const person = item.assignee_id ? personOf(members, item.assignee_id) : null
  return (
    <PeoplePicker
      align={align}
      label="Assign to"
      selected={person ? [person.id] : []}
      onPick={(id) => {
        if (id !== item.assignee_id) onChange(id)
      }}
      trigger={
        <Button
          type="button"
          size={named ? "sm" : "icon-sm"}
          variant="ghost"
          disabled={disabled}
          data-workspace-control
          className={cn("shrink-0 font-normal", named && "max-w-full min-w-0 gap-2 px-1.5", !(named && person) && "text-muted-foreground")}
          aria-label={person ? `Assigned to ${person.name}. Change` : `Assign ${item.label || "this to-do"}`}
          title={person?.name ?? "Assign"}
        >
          {person ? <UserAvatar size="sm" name={person.name} src={person.avatarUrl ?? null} /> : <IconUserPlus />}
          {named ? <span className="min-w-0 truncate max-md:sr-only">{person?.name ?? "Assign"}</span> : null}
        </Button>
      }
    />
  )
}

/** A due date: quick picks, any date, or none. */
export function TodoDueField({
  item,
  closingAt,
  now,
  named = false,
  disabled,
  onChange,
  align
}: {
  item: Fields
  closingAt: string | null
  now: number
  named?: boolean
  disabled?: boolean
  onChange: (dueOn: string | null) => void
  align?: "start" | "end"
}) {
  const due = item.due_on
  const late = !item.completed_at && dueAfterClosing(due, closingAt)
  const overdue = !item.completed_at && isOverdue(due, now)
  const label = due ? dueLabel(due, now) : null
  return (
    <DuePicker
      value={due}
      closingAt={closingAt}
      now={now}
      align={align}
      onPick={(value) => {
        if (value !== due) onChange(value)
      }}
      trigger={
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={disabled}
          data-workspace-control
          {...preloadCalendar}
          className={cn(
            "shrink-0 gap-1 px-2 text-xs font-normal text-muted-foreground",
            named ? "px-1.5 text-[0.8rem]" : !due && "w-(--control-sm) px-0",
            named && due && "text-foreground",
            late && "text-warning",
            overdue && "text-destructive"
          )}
          aria-label={
            label
              ? `Due ${label}${overdue ? ", overdue" : ""}${late ? ", after the tender closes" : ""}. Change`
              : `Set a due date for ${item.label || "this to-do"}`
          }
        >
          <IconCalendarEvent className={named ? undefined : "size-4"} />
          {label ? <span className="tabular-nums">{label}</span> : named ? <span className="max-md:sr-only">Set date</span> : null}
        </Button>
      }
    />
  )
}

/** The calendar a due date is picked from, also for several to-dos at once. */
export function DuePicker({
  value,
  closingAt = null,
  now,
  clearable = Boolean(value),
  onPick,
  trigger,
  align = "end"
}: {
  value: string | null
  closingAt?: string | null
  now: number
  clearable?: boolean
  onPick: (dueOn: string | null) => void
  trigger: ReactNode
  align?: "start" | "center" | "end"
}) {
  const [open, setOpen] = useState(false)
  const today = sastToday(now)
  // Left out once it has passed, or when Today or Tomorrow already says it.
  const closingDay = dayBeforeClosing(closingAt)
  const beforeClosing = closingDay && closingDay > addDays(today, 1) ? closingDay : null
  const pick = (next: string | null) => {
    setOpen(false)
    onPick(next)
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        data-calendar-popup=""
        data-workspace-control
        align={align}
        onClick={(event) => event.stopPropagation()}
        className="max-h-(--radix-popover-content-available-height) w-64 overflow-y-auto overscroll-contain pointer-coarse:w-72"
      >
        <div className="grid grid-cols-2 gap-1.5">
          <Button size="sm" variant="outline" className="font-normal" onClick={() => pick(today)}>
            Today
          </Button>
          <Button size="sm" variant="outline" className="font-normal" onClick={() => pick(addDays(today, 1))}>
            Tomorrow
          </Button>
          {beforeClosing ? (
            <Button size="sm" variant="outline" className="col-span-2 justify-start font-normal" onClick={() => pick(beforeClosing)}>
              Day before closing
              <span className="ml-auto text-xs text-muted-foreground">{dueLabel(beforeClosing, now)}</span>
            </Button>
          ) : null}
        </div>
        <DateCalendar value={value ?? ""} onPick={pick} />
        {dueAfterClosing(value, closingAt) ? <p className="text-xs text-warning">This is after the tender closes.</p> : null}
        {clearable ? (
          <Button variant="ghost" className="w-full justify-start font-normal text-muted-foreground" onClick={() => pick(null)}>
            Clear date
          </Button>
        ) : null}
      </PopoverContent>
    </Popover>
  )
}
