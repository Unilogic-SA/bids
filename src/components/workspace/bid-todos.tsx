"use client"
import { useRef, useState } from "react"
import { toast } from "sonner"
import { IconCalendarEvent, IconCheck, IconPlus, IconTrash, IconUser, IconUserPlus } from "@tabler/icons-react"
import { useOpenSettings } from "@/components/app-shell/settings-context"
import { DateInput } from "@/components/date-input"
import { UserAvatar } from "@/components/account/user-avatar"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Skeleton } from "@/components/ui/skeleton"
import { TODO_LIMIT, type Todo, type TodoList, type TodoMember, type TodoSnapshot } from "@/lib/workspace/todos"
import {
  addDays,
  dayBeforeClosing,
  dueAfterClosing,
  dueLabel,
  isOverdue,
  sastToday
} from "@/lib/workspace/todo-dates"
import { cn } from "@/lib/utils"

/**
 * A bid's to-dos. Each change saves on its own; a failed save is undone and
 * explained inline. Names save when the field loses focus or on Enter.
 */
export function BidTodos({
  list,
  state,
  status,
  disabled,
  onRetry,
  members,
  membersFailed = false,
  onRetryMembers,
  closingAt,
  now
}: {
  list: TodoList
  state: TodoSnapshot
  status: "loading" | "ready" | "error"
  disabled: boolean
  onRetry: () => void
  /** People in the workspace, or null while they load. */
  members: TodoMember[] | null
  /** The roster couldn't be read, so the person picker says so instead of waiting. */
  membersFailed?: boolean
  /** Reads the roster again after it failed. */
  onRetryMembers?: () => void
  closingAt: string | null
  now: number
}) {
  const [draft, setDraft] = useState("")
  const { items } = state
  const full = items.length >= TODO_LIMIT
  const done = items.filter((item) => item.completed_at).length
  const ready = status === "ready"
  const add = () => {
    // Keep the typed text if it can't be added yet.
    if (disabled || !ready) return
    if (list.add(draft)) setDraft("")
  }
  // Deleting is immediate; Undo puts the to-do back with its date, person and tick.
  const remove = (item: Todo) => {
    list.remove(item.id)
    toast("To-do deleted", {
      description: item.label,
      action: { label: "Undo", onClick: () => void list.restore(item) }
    })
  }
  // "Saved" only makes sense next to to-dos; after the last one is removed
  // the section says nothing.
  const statusText = state.saving
    ? "Saving…"
    : state.edited && !state.error && items.length
      ? "Saved"
      : ""
  return (
    <section className="space-y-3 border-t pt-5" aria-labelledby="bid-todos-heading">
      <div className="flex items-center justify-between">
        <h3 id="bid-todos-heading" className="text-sm font-medium">To-dos</h3>
        {ready && items.length ? (
          <span className="text-xs tabular-nums text-muted-foreground">
            {done}/{items.length}
          </span>
        ) : null}
      </div>
      {status === "loading" ? (
        <div aria-hidden="true">
          <Skeleton className="h-9 w-full max-md:h-10" />
        </div>
      ) : status === "error" ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-xs text-muted-foreground">To-dos couldn’t be loaded.</p>
          <Button size="sm" onClick={onRetry}>
            Retry
          </Button>
        </div>
      ) : !items.length ? (
        // Same height as one to-do, so the section doesn't jump when the list arrives.
        <p className="flex h-9 items-center text-xs text-muted-foreground max-md:h-10">
          No to-dos yet. Add the first one below.
        </p>
      ) : (
        <div className="space-y-2">
          {items.map((item, index) => (
            <div key={item.id} className="group flex flex-wrap items-center gap-x-2 gap-y-1">
              <Checkbox
                className="relative before:absolute before:-inset-3.5 before:content-[''] sm:before:hidden"
                aria-label={`Complete ${item.label || `to-do ${index + 1}`}`}
                checked={item.completed_at !== null}
                disabled={disabled}
                onCheckedChange={(checked) => list.setDone(item.id, checked === true)}
              />
              <Input
                aria-label={`To-do ${index + 1}`}
                aria-invalid={!item.label.trim()}
                value={item.label}
                maxLength={200}
                enterKeyHint="done"
                className={cn(
                  "min-w-0 flex-1 basis-0 border-transparent bg-transparent px-2 shadow-none hover:border-input hover:bg-muted/40 focus-visible:border-ring focus-visible:bg-card focus-visible:text-foreground focus-visible:no-underline dark:bg-transparent",
                  item.completed_at && "text-muted-foreground line-through"
                )}
                disabled={disabled}
                onChange={(event) => list.draft(item.id, event.target.value)}
                onBlur={() => list.commit(item.id)}
                onKeyDown={(event) => {
                  if (event.key !== "Enter" || event.nativeEvent.isComposing) return
                  event.preventDefault()
                  list.commit(item.id)
                }}
              />
              {/* On phones these sit on a second line, so the name keeps the full width. */}
              <div className="order-last flex w-full items-center gap-1 pl-6 sm:order-none sm:w-auto sm:pl-0">
                <TodoAssignee
                  item={item}
                  members={members}
                  failed={membersFailed}
                  onRetry={onRetryMembers}
                  disabled={disabled}
                  onChange={(assigneeId) => list.assign(item.id, assigneeId)}
                />
                <TodoDue
                  item={item}
                  closingAt={closingAt}
                  now={now}
                  disabled={disabled}
                  onChange={(dueOn) => list.setDue(item.id, dueOn)}
                />
              </div>
              <Button
                size="icon-sm"
                variant="ghost"
                disabled={disabled}
                className="shrink-0 text-muted-foreground hover:text-destructive"
                aria-label={`Delete ${item.label || `to-do ${index + 1}`}`}
                onClick={() => remove(item)}
              >
                <IconTrash />
              </Button>
            </div>
          ))}
        </div>
      )}
      {/* Not disabled while saving, so focus stays here for the next to-do. */}
      <div className="flex items-center gap-2">
        <Input
          aria-label="Add a to-do"
          placeholder={full ? "50 to-dos is the most a bid can hold" : "Add a to-do"}
          value={draft}
          maxLength={200}
          enterKeyHint="done"
          disabled={disabled || !ready || full}
          onChange={(event) => setDraft(event.target.value)}
          onFocus={(event) => keepInView(event.currentTarget)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.nativeEvent.isComposing) return
            event.preventDefault()
            add()
          }}
        />
        <Button
          type="button"
          className="shrink-0"
          disabled={disabled || !ready || full || !draft.trim()}
          // Keep focus in the field so the next to-do can be typed straight away.
          onMouseDown={(event) => event.preventDefault()}
          onClick={add}
        >
          <IconPlus data-icon="inline-start" />
          Add to-do
        </Button>
      </div>
      {/* The live region stays mounted so screen readers hear each change. */}
      <p role="status" className={cn("text-xs text-muted-foreground", !statusText && "sr-only")}>
        {statusText}
      </p>
      {state.error ? (
        <p role="alert" className="text-xs text-destructive">
          {state.error}
        </p>
      ) : null}
    </section>
  )
}

/**
 * On phones the keyboard opens after focus and can cover the input at the
 * bottom of the drawer, so scroll it into view once the keyboard is up.
 */
function keepInView(input: HTMLInputElement) {
  if (!window.matchMedia("(max-width: 767px)").matches) return
  const viewport = window.visualViewport
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  const scroll = () => input.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" })
  window.setTimeout(scroll, 300)
  if (!viewport) return
  const onResize = () => {
    if (document.activeElement === input) scroll()
  }
  viewport.addEventListener("resize", onResize)
  input.addEventListener(
    "blur",
    () => viewport.removeEventListener("resize", onResize),
    { once: true }
  )
}

const photoOf = (members: TodoMember[] | null, id: string | null) =>
  (id && members?.find((member) => member.id === id)?.avatarUrl) || null
const nameOf = (members: TodoMember[] | null, id: string | null) =>
  !id ? null : members ? members.find((member) => member.id === id)?.name ?? "Former member" : "Someone"

/**
 * Who does this to-do. Always shown: with teammates it lists them; when it's
 * just you, it offers "Invite a teammate", which opens Settings on Team.
 */
function TodoAssignee({
  item,
  members,
  failed,
  onRetry,
  disabled,
  onChange
}: {
  item: Todo
  /** Null while the roster loads. */
  members: TodoMember[] | null
  failed: boolean
  onRetry?: () => void
  disabled: boolean
  onChange: (assigneeId: string | null) => void
}) {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const openSettings = useOpenSettings()
  const name = nameOf(members, item.assignee_id)
  const alone = members !== null && members.length <= 1
  const pick = (assigneeId: string | null) => {
    setOpen(false)
    if (assigneeId !== item.assignee_id) onChange(assigneeId)
  }
  const options: { id: string | null; name: string }[] = members
    ? [{ id: null, name: "No one" }, ...members.map((member) => ({ id: member.id, name: alone ? "Just you" : member.name }))]
    : []
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          ref={trigger}
          size="icon-sm"
          variant="ghost"
          disabled={disabled}
          className="shrink-0 rounded-full text-muted-foreground"
          aria-label={name ? `Assigned to ${name}. Change` : `Assign ${item.label || "this to-do"}`}
          title={name ?? "Assign"}
        >
          {name ? (
            <UserAvatar size="sm" name={name} src={photoOf(members, item.assignee_id)} />
          ) : (
            <IconUser />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-60 p-1">
        {members === null ? (
          <div role="status" className="flex flex-col items-start gap-1 px-2 py-1.5 text-xs text-muted-foreground">
            {failed ? "Your team couldn’t be loaded." : "Loading your team…"}
            {failed && onRetry ? (
              <Button variant="link" size="sm" className="h-auto px-0 text-sm" onClick={onRetry}>
                Try again
              </Button>
            ) : null}
          </div>
        ) : (
          <ul className="max-h-64 overflow-y-auto" aria-label="Assign to">
            {options.map((member) => (
              <li key={member.id ?? "none"}>
                <Button
                  variant="ghost"
                  className="w-full justify-start gap-2 px-2 font-normal"
                  onClick={() => pick(member.id)}
                >
                  {member.id ? (
                    <UserAvatar size="sm" name={nameOf(members, member.id) ?? member.name} src={photoOf(members, member.id)} />
                  ) : (
                    <IconUser className="size-6 p-0.5 text-muted-foreground" />
                  )}
                  <span className="min-w-0 flex-1 truncate text-left">{member.name}</span>
                  {member.id === item.assignee_id ? <IconCheck className="text-muted-foreground" /> : null}
                </Button>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-1 border-t pt-1">
          {alone ? <p className="px-2 py-1 text-xs text-muted-foreground">It’s just you in this workspace.</p> : null}
          <Button
            variant="ghost"
            className="w-full justify-start gap-2 px-2 font-normal"
            onClick={() => {
              setOpen(false)
              openSettings("team", trigger.current)
            }}
          >
            <IconUserPlus className="size-6 p-0.5 text-muted-foreground" />
            Invite a teammate
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

/** A due date: quick picks, any date, or none. */
function TodoDue({
  item,
  closingAt,
  now,
  disabled,
  onChange
}: {
  item: Todo
  closingAt: string | null
  now: number
  disabled: boolean
  onChange: (dueOn: string | null) => void
}) {
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState(item.due_on ?? "")
  const today = sastToday(now)
  // Once that day has passed the shortcut means nothing, so it goes.
  const closingDay = dayBeforeClosing(closingAt)
  const beforeClosing = closingDay && closingDay >= today ? closingDay : null
  const due = item.due_on
  const late = dueAfterClosing(due, closingAt)
  const overdue = !item.completed_at && isOverdue(due, now)
  const pick = (value: string | null) => {
    setOpen(false)
    if (value !== due) onChange(value)
  }
  const label = due ? dueLabel(due, now) : null
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) setTyped(due ?? "")
        setOpen(next)
      }}
    >
      <PopoverTrigger asChild>
        <Button
          size="sm"
          variant="ghost"
          disabled={disabled}
          className={cn(
            "shrink-0 gap-1 px-2 text-xs font-normal text-muted-foreground",
            !due && "w-9 px-0 md:w-7",
            late && "text-warning",
            overdue && "text-destructive"
          )}
          aria-label={
            label
              ? `Due ${label}${overdue ? ", overdue" : ""}${late ? ", after the tender closes" : ""}. Change`
              : `Set a due date for ${item.label}`
          }
        >
          <IconCalendarEvent />
          {label ? <span className="tabular-nums">{label}</span> : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 space-y-2 p-2">
        <div className="grid gap-1">
          <Button variant="ghost" className="justify-start font-normal" onClick={() => pick(today)}>
            Today
          </Button>
          <Button variant="ghost" className="justify-start font-normal" onClick={() => pick(addDays(today, 1))}>
            Tomorrow
          </Button>
          {beforeClosing ? (
            <Button variant="ghost" className="justify-start font-normal" onClick={() => pick(beforeClosing)}>
              Day before closing
              <span className="ml-auto text-xs text-muted-foreground">{dueLabel(beforeClosing, now)}</span>
            </Button>
          ) : null}
        </div>
        <DateInput
          aria-label="Due date"
          min="2000-01-01"
          max="2100-12-31"
          value={typed}
          placeholder="Pick a date"
          onValueChange={(value) => {
            setTyped(value)
            // Typing a year passes through years like 0020; wait for a real one.
            if (/^\d{4}-\d{2}-\d{2}$/.test(value) && value >= "2000-01-01" && value <= "2100-12-31") pick(value)
          }}
        />
        {late ? (
          <p className="text-xs text-warning">This is after the tender closes.</p>
        ) : null}
        {due ? (
          <Button variant="ghost" className="w-full justify-start font-normal text-muted-foreground" onClick={() => pick(null)}>
            Clear date
          </Button>
        ) : null}
      </PopoverContent>
    </Popover>
  )
}
