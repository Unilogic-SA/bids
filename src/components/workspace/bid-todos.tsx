"use client"
import { useState } from "react"
import { IconTrash } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { TODO_LIMIT, type TodoList, type TodoSnapshot } from "@/lib/workspace/todos"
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
  onRetry
}: {
  list: TodoList
  state: TodoSnapshot
  status: "loading" | "ready" | "error"
  disabled: boolean
  onRetry: () => void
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
  const statusText = state.saving ? "Saving…" : state.edited && !state.error ? "Saved" : ""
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
        <div className="space-y-2" aria-hidden="true">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-2/3" />
        </div>
      ) : status === "error" ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-xs text-muted-foreground">To-dos couldn’t be loaded.</p>
          <Button size="sm" variant="outline" className="h-10 sm:h-8" onClick={onRetry}>
            Retry
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((item, index) => (
            <div key={item.id} className="group flex items-center gap-2">
              <Checkbox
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
                  "h-10 border-transparent sm:h-8 bg-transparent px-2 shadow-none hover:border-input hover:bg-muted/40 focus-visible:border-ring focus-visible:bg-background focus-visible:text-foreground focus-visible:no-underline dark:bg-transparent",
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
              <Button
                size="icon-sm"
                variant="ghost"
                disabled={disabled}
                className="size-10 shrink-0 text-muted-foreground hover:text-destructive sm:size-8"
                aria-label={`Remove ${item.label || `to-do ${index + 1}`}`}
                onClick={() => list.remove(item.id)}
              >
                <IconTrash />
              </Button>
            </div>
          ))}
        </div>
      )}
      {/* Not disabled while saving, so focus stays here for the next to-do. */}
      <Input
        aria-label="Add a to-do"
        placeholder={full ? "50 to-dos is the most a bid can hold" : "Add a to-do"}
        value={draft}
        maxLength={200}
        enterKeyHint="done"
        className="h-10 sm:h-8"
        disabled={disabled || !ready || full}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || event.nativeEvent.isComposing) return
          event.preventDefault()
          add()
        }}
      />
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
