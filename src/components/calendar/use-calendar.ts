"use client"
import { useCallback, useEffect, useState } from "react"
import { useWorkspace } from "@/components/workspace/workspace-provider"
import { readRanges } from "@/lib/calendar/range"
import { readCalendar, type CalendarData } from "@/lib/calendar/read"
import { onReturn } from "@/lib/on-return"
import { readAgain } from "@/lib/read-again"

/** What was last shown, so coming back to the calendar from another tab shows it at once. Never outlives the page or its owner. */
let last: { owner: string; seen: Record<string, CalendarData> } | null = null

/**
 * What the calendar shows around a day. Days already seen show at once and are
 * read again behind the scenes, as they are on coming back to the tab and
 * after any change in this workspace.
 */
export function useCalendar(day: string, today: string, refresh: number) {
  const { companyId, identity, revision } = useWorkspace()
  const owner = identity && companyId ? `${identity}:${companyId}` : null
  const asked = JSON.stringify(readRanges(day, today))
  const key = `${owner}:${asked}`
  const [seen, setSeen] = useState<Record<string, CalendarData>>(() => (last && last.owner === owner ? last.seen : {}))
  const [failed, setFailed] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    last = owner ? { owner, seen: Object.fromEntries(Object.entries(seen).filter(([range]) => range.startsWith(`${owner}:`))) } : null
  }, [owner, seen])
  useEffect(() => {
    if (!owner || !companyId) return
    let controller = new AbortController()
    const load = () => {
      controller.abort()
      controller = new AbortController()
      const { signal } = controller
      readAgain(() => readCalendar(companyId, JSON.parse(asked), signal), signal).then(
        (data) => {
          if (signal.aborted) return
          setFailed(null)
          setSeen((previous) => ({ ...previous, [key]: data }))
        },
        () => {
          if (!signal.aborted) setFailed(key)
        }
      )
    }
    load()
    const stop = onReturn(load)
    return () => {
      controller.abort()
      stop()
    }
  }, [owner, companyId, asked, key, revision, refresh, attempt])
  const retry = useCallback(() => setAttempt((value) => value + 1), [])
  return { data: seen[key] ?? null, failed: failed === key, retry }
}
