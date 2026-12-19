"use client"
import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { useWorkspace } from "@/components/workspace/workspace-provider"
import { withTodoDay, withTodoDone, type CalendarItem, type DayRange } from "@/lib/calendar/items"
import { longDay } from "@/lib/calendar/range"
import { readCalendar, type CalendarData } from "@/lib/calendar/read"
import type { TodoResult } from "@/lib/workspace/todos"
import { onReturn } from "@/lib/on-return"
import { readAgain } from "@/lib/read-again"
import { sastToday } from "@/lib/workspace/todo-dates"
import { setTodoDone, setTodoDue } from "@/lib/workspace/todo-actions"

/**
 * What the calendar shows between two days. Days already seen show at once and
 * are read again behind the scenes, as they are on coming back to the tab and
 * after any change in this workspace.
 */
export function useCalendar({ from, to }: DayRange, refresh: number) {
  const { companyId, identity, revision, trackOperation } = useWorkspace()
  const owner = identity && companyId ? `${identity}:${companyId}` : null
  const key = `${owner}:${from}:${to}`
  const [seen, setSeen] = useState<Record<string, CalendarData>>({})
  const [failed, setFailed] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const latest = useRef(0)
  useEffect(() => {
    if (!owner || !companyId) return
    let controller = new AbortController()
    const load = () => {
      controller.abort()
      controller = new AbortController()
      const { signal } = controller
      const request = ++latest.current
      readAgain(() => readCalendar(companyId, { from, to }, signal), signal).then(
        (data) => {
          if (signal.aborted || request !== latest.current) return
          setFailed(null)
          setSeen((previous) => ({ ...previous, [key]: data }))
        },
        () => {
          if (!signal.aborted && request === latest.current) setFailed(key)
        }
      )
    }
    load()
    const stop = onReturn(load)
    return () => {
      controller.abort()
      stop()
    }
  }, [owner, companyId, from, to, key, revision, refresh, attempt])
  const retry = useCallback(() => setAttempt((value) => value + 1), [])
  /** Shows a change to a to-do at once, and puts it back with a message if it can't be saved. */
  async function change(save: Promise<TodoResult>, after: (items: CalendarItem[]) => CalendarItem[], before: (items: CalendarItem[]) => CalendarItem[]) {
    const show = (edit: typeof after) => setSeen((previous) => Object.fromEntries(Object.entries(previous).map(([range, data]) => [range, { ...data, items: edit(data.items) }])))
    show(after)
    const result = await trackOperation(save).catch(() => null)
    // A read that began before this was saved would put the old value back.
    latest.current++
    show(result?.ok ? after : before)
    if (!result?.ok) toast.error(result?.message ?? "Your change couldn’t be saved. Try again.")
    retry()
    return Boolean(result?.ok)
  }
  async function setDone(item: CalendarItem, done: boolean): Promise<void> {
    const id = item.todo?.id
    if (!id || !companyId) return
    const saved = await change(setTodoDone(companyId, id, done), (items) => withTodoDone(items, id, done), (items) => withTodoDone(items, id, !done))
    if (saved && done) toast.success("To-do done", { description: item.title, action: { label: "Undo", onClick: () => void setDone(item, false) } })
  }
  async function moveTodo(item: CalendarItem, day: string): Promise<void> {
    const id = item.todo?.id
    if (!id || !companyId || day === item.day) return
    const saved = await change(setTodoDue(companyId, id, day), (items) => withTodoDay(items, id, day), (items) => withTodoDay(items, id, item.day))
    if (saved) toast.success(`Due ${longDay(day, sastToday())}`, { description: item.title, action: { label: "Undo", onClick: () => void moveTodo({ ...item, day }, item.day) } })
  }
  return { setDone, moveTodo, data: seen[key] ?? null, failed: failed === key, retry }
}
