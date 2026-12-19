"use client"
import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { useWorkspace } from "@/components/workspace/workspace-provider"
import { withTodoDone, type CalendarItem, type DayRange } from "@/lib/calendar/items"
import { readCalendar, type CalendarData } from "@/lib/calendar/read"
import { onReturn } from "@/lib/on-return"
import { readAgain } from "@/lib/read-again"
import { setTodoDone } from "@/lib/workspace/todo-actions"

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
  /** Finishes or reopens a to-do. It shows at once, and goes back with a message if it can't be saved. */
  async function setDone(item: CalendarItem, done: boolean): Promise<void> {
    const id = item.todo?.id
    if (!id || !companyId) return
    const show = (value: boolean) =>
      setSeen((previous) => Object.fromEntries(Object.entries(previous).map(([range, data]) => [range, { ...data, items: withTodoDone(data.items, id, value) }])))
    show(done)
    const result = await trackOperation(setTodoDone(companyId, id, done)).catch(() => null)
    // A read that began before this was saved would put the old value back.
    latest.current++
    show(result?.ok ? done : !done)
    if (!result?.ok) toast.error(result?.message ?? "Your change couldn’t be saved. Try again.")
    else if (done) toast.success("To-do done", { description: item.title, action: { label: "Undo", onClick: () => void setDone(item, false) } })
    retry()
  }
  return { setDone, data: seen[key] ?? null, failed: failed === key, retry }
}
