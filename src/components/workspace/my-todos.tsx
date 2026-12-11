"use client"
import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { normalizeTenderTitle } from "@/lib/tenders/presentation"
import { groupMyTodos, type MyTodo, type MyTodos } from "@/lib/workspace/my-todos"
import { listMyTodos, setTodoDone } from "@/lib/workspace/todo-actions"
import { dueLabel, initials, isOverdue } from "@/lib/workspace/todo-dates"
import type { TodoMember } from "@/lib/workspace/todos"
import { cn } from "@/lib/utils"

type State = { key: string; data: MyTodos | null; failed: boolean }

/**
 * The caller's open to-dos for one workspace. Reloads when `reloadKey`
 * changes and when the page comes back into view. A failed read keeps the
 * last list.
 */
export function useMyTodos(companyId: string | null, identity: string | null, reloadKey: string) {
  const scope = companyId && identity ? `${identity}:${companyId}` : null
  const [state, setState] = useState<State | null>(null)
  const latest = useRef(0)
  const load = useCallback(() => {
    if (!scope || !companyId) return Promise.resolve()
    const request = ++latest.current
    return listMyTodos(companyId)
      .catch(() => null)
      .then((data) => {
        if (request !== latest.current) return
        setState((previous) =>
          data
            ? { key: scope, data, failed: false }
            : { key: scope, data: previous?.key === scope ? previous.data : null, failed: true }
        )
      })
  }, [scope, companyId])
  useEffect(() => {
    void load()
    const visible = () => {
      if (document.visibilityState === "visible" && navigator.onLine) void load()
    }
    document.addEventListener("visibilitychange", visible)
    window.addEventListener("online", visible)
    window.addEventListener("focus", visible)
    return () => {
      document.removeEventListener("visibilitychange", visible)
      window.removeEventListener("online", visible)
      window.removeEventListener("focus", visible)
    }
  }, [load, reloadKey])
  const current = state && state.key === scope ? state : null
  const drop = useCallback(
    (id: string) =>
      setState((previous) =>
        previous?.data
          ? { ...previous, data: { ...previous.data, items: previous.data.items.filter((item) => item.id !== id) } }
          : previous
      ),
    []
  )
  return {
    data: current?.data ?? null,
    status: current?.data ? "ready" : current?.failed ? "error" : "loading",
    reload: load,
    drop
  } as const
}
export type MyTodosState = ReturnType<typeof useMyTodos>

const FADE_MS = 1200

/** "My to-dos" on Bids: every open to-do assigned to the caller, grouped by when it's due. */
export function MyTodosView({
  companyId,
  todos,
  members = null,
  now,
  onOpenBid,
  onShowBids,
  onChanged
}: {
  companyId: string
  todos: MyTodosState
  /** People in the workspace, for the assignee's avatar; null while they load. */
  members?: TodoMember[] | null
  now: number
  onOpenBid: (bidId: string) => void
  /** Back to the Bids tab, from the empty state. */
  onShowBids: () => void
  onChanged: () => void
}) {
  const [ticked, setTicked] = useState<Set<string>>(() => new Set())
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>())
  useEffect(() => {
    const pending = timers.current
    return () => {
      for (const timer of pending.values()) clearTimeout(timer)
    }
  }, [])
  const mark = (id: string, on: boolean) =>
    setTicked((previous) => {
      const next = new Set(previous)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })
  async function tick(item: MyTodo) {
    if (ticked.has(item.id)) return
    mark(item.id, true)
    const result = await setTodoDone(companyId, item.id, true).catch(() => null)
    if (!result?.ok) {
      mark(item.id, false)
      toast.error(result?.message ?? "Your change couldn’t be saved. Try again.")
      if (result?.code === "gone") void todos.reload()
      return
    }
    onChanged()
    timers.current.set(
      item.id,
      setTimeout(() => {
        timers.current.delete(item.id)
        todos.drop(item.id)
        mark(item.id, false)
      }, FADE_MS)
    )
    toast.success("To-do done", {
      action: { label: "Undo", onClick: () => void undo(item) }
    })
  }
  async function undo(item: MyTodo) {
    const timer = timers.current.get(item.id)
    if (timer) clearTimeout(timer)
    timers.current.delete(item.id)
    const result = await setTodoDone(companyId, item.id, false).catch(() => null)
    if (!result?.ok) {
      if (result && result.code !== "unavailable") {
        toast.error(result.message)
        if (result.code === "gone") void todos.reload()
        return
      }
      toast.error("Undo couldn’t be saved.", {
        action: { label: "Try again", onClick: () => void undo(item) }
      })
      return
    }
    onChanged()
    await todos.reload()
    mark(item.id, false)
  }

  if (todos.status === "loading")
    return (
      <div className="space-y-3" aria-hidden="true">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
      </div>
    )
  if (todos.status === "error" && !todos.data)
    return (
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm text-muted-foreground">Your to-dos couldn’t be loaded.</p>
        <Button size="sm" onClick={() => void todos.reload()}>
          Retry
        </Button>
      </div>
    )
  const data = todos.data!
  if (!data.items.length)
    return (
      <Empty className="items-start justify-start gap-3 px-0 py-8 text-left">
        <EmptyHeader className="max-w-md items-start">
          <EmptyTitle>{data.solo ? "No open to-dos" : "Nothing assigned to you"}</EmptyTitle>
          <EmptyDescription>
            {data.solo ? "Add to-dos on a bid and they show up here." : "To-dos assigned to you on any bid show up here."}
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent className="flex-row items-start">
          <Button size="sm" onClick={onShowBids}>
            Open a bid
          </Button>
        </EmptyContent>
      </Empty>
    )
  return (
    <div className="space-y-6">
      {groupMyTodos(data.items, now).map((group) => (
        <section key={group.key} aria-labelledby={`my-todos-${group.key}`} className="space-y-2">
          <h2
            id={`my-todos-${group.key}`}
            className={cn(
              "text-xs font-medium text-muted-foreground",
              group.key === "overdue" && "text-destructive"
            )}
          >
            {group.label} <span className="tabular-nums">· {group.items.length}</span>
          </h2>
          <ul className="divide-y rounded-lg border">
            {group.items.map((item) => {
              const done = ticked.has(item.id)
              const title = normalizeTenderTitle(item.bid_title) || item.tender_no || "Saved tender"
              return (
                <li
                  key={item.id}
                  className={cn(
                    "flex min-w-0 items-start gap-1 pr-3 transition-opacity duration-700",
                    done && "opacity-40"
                  )}
                >
                  <label className="flex size-11 shrink-0 cursor-pointer items-center justify-center">
                    <Checkbox
                      aria-label={`Complete ${item.label}`}
                      checked={done}
                      disabled={done}
                      onCheckedChange={(checked) => {
                        if (checked === true) void tick(item)
                      }}
                    />
                  </label>
                  <div className="min-w-0 flex-1 py-2.5">
                    <p className={cn("text-sm break-words", done && "line-through")}>{item.label}</p>
                    <Button
                      type="button"
                      variant="link"
                      className="mt-0.5 block h-auto max-w-full truncate p-0 text-left text-xs font-normal text-muted-foreground max-md:h-auto"
                      onClick={() => onOpenBid(item.bid_id)}
                    >
                      {title}
                    </Button>
                  </div>
                  {(() => {
                    const assignee = item.assignee_id ? members?.find((member) => member.id === item.assignee_id) : null
                    return assignee ? (
                      <Avatar size="sm" className="mt-2 shrink-0" title={`Assigned to ${assignee.name}`}>
                        <AvatarFallback aria-label={`Assigned to ${assignee.name}`}>{initials(assignee.name)}</AvatarFallback>
                      </Avatar>
                    ) : null
                  })()}
                  {item.due_on ? (
                    <span
                      className={cn(
                        "mt-2.5 shrink-0 rounded-md border px-1.5 py-0.5 text-xs tabular-nums text-muted-foreground",
                        isOverdue(item.due_on, now) && "border-destructive/40 text-destructive"
                      )}
                    >
                      {dueLabel(item.due_on, now)}
                    </span>
                  ) : null}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
