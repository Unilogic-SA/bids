"use client"
import { useState } from "react"
import { toast } from "sonner"
import { IconPlus, IconTrash } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { todoStatus } from "@/lib/workspace/statuses"
import { TODO_LIMIT, type Todo, type TodoList, type TodoSnapshot } from "@/lib/workspace/todos"
import { cn } from "@/lib/utils"
import { TodoAssigneeField, TodoDueField, TodoStatusField } from "./todo-fields"
import { useBoard } from "./workspace-board"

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
  closingAt,
  now
}: {
  list: TodoList
  state: TodoSnapshot
  status: "loading" | "ready" | "error"
  disabled: boolean
  onRetry: () => void
  closingAt: string | null
  now: number
}) {
  const [draft, setDraft] = useState("")
  const statuses = useBoard().statuses.todo.statuses
  const { items } = state
  const full = items.length >= TODO_LIMIT
  const done = items.filter((item) => item.completed_at).length
  const ready = status === "ready"
  const add = () => {
    // Keep the typed text if it can't be added yet.
    if (disabled || !ready) return
    // If it can't be saved it comes back, unless the next one is being typed.
    if (list.add(draft, (label) => setDraft((current) => current || label))) setDraft("")
  }
  // Deleting is immediate; Undo puts the to-do back with its date, person and status.
  const remove = (item: Todo) => {
    list.remove(item.id)
    toast("To-do deleted", {
      description: item.label,
      action: { label: "Undo", onClick: () => void list.restore(item, todoStatus(item, statuses)) }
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
                <TodoStatusField
                  item={item}
                  disabled={disabled}
                  className="max-w-32"
                  onChange={(next) => list.setStatus(item.id, next)}
                />
                <TodoAssigneeField
                  item={item}
                  disabled={disabled}
                  onChange={(assigneeId) => list.assign(item.id, assigneeId)}
                />
                <TodoDueField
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
        <p role="alert" className="break-words text-xs text-destructive">
          {state.error}
        </p>
      ) : null}
    </section>
  )
}
