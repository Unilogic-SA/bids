"use client"
import { useCallback, useEffect, useRef, useState } from "react"
import { useWorkspace } from "@/components/workspace/workspace-provider"
import type { DayRange } from "@/lib/calendar/items"
import { readCalendar, type CalendarData } from "@/lib/calendar/read"
import { onReturn } from "@/lib/on-return"
import { readAgain } from "@/lib/read-again"

/**
 * What the calendar shows between two days. Days already seen show at once and
 * are read again behind the scenes, as they are on coming back to the tab and
 * after any change in this workspace.
 */
export function useCalendar({ from, to }: DayRange, refresh: number) {
  const { companyId, identity, revision } = useWorkspace()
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
  return { data: seen[key] ?? null, failed: failed === key, retry }
}
