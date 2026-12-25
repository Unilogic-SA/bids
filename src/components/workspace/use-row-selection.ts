"use client"
import { useRef, useState, type MouseEvent } from "react"

/**
 * Ticked rows in a table. Shift-click ticks everything between the last row
 * clicked and this one. Rows that leave the list stop counting.
 */
export function useRowSelection(ids: string[]) {
  const [ticked, setTicked] = useState<Set<string>>(() => new Set())
  const shift = useRef(false)
  const last = useRef<string | null>(null)
  // The checkbox used last, which takes the focus back when the bar goes.
  const box = useRef<HTMLElement | null>(null)
  const selected = ids.filter((id) => ticked.has(id))
  return {
    selected,
    has: (id: string) => ticked.has(id),
    /** For the header's checkbox. */
    all: selected.length ? (selected.length === ids.length ? true : ("indeterminate" as const)) : false,
    setAll: (on: boolean) => setTicked(new Set(on ? ids : [])),
    only: (next: Iterable<string>) => setTicked(new Set(next)),
    /** Unticks everything from the bar, which then closes. */
    clear: () => {
      setTicked(new Set())
      if (box.current?.isConnected) box.current.focus({ preventScroll: true })
    },
    /** The row ticked most recently, where the way to the bar is offered. */
    latest: [...ticked].reverse().find((id) => ids.includes(id)) ?? null,
    /** Spread on the header's checkbox. */
    head: () => ({
      onClick: (event: MouseEvent<HTMLElement>) => {
        box.current = event.currentTarget
      }
    }),
    /** Spread on a row's checkbox. */
    row: (id: string) => ({
      checked: ticked.has(id),
      // Runs before onCheckedChange, which doesn't say whether Shift was down.
      onClick: (event: MouseEvent<HTMLElement>) => {
        shift.current = event.shiftKey
        box.current = event.currentTarget
      },
      onCheckedChange: (checked: boolean | "indeterminate") => {
        const from = shift.current && last.current ? ids.indexOf(last.current) : -1
        const to = ids.indexOf(id)
        const range = from < 0 ? [id] : ids.slice(Math.min(from, to), Math.max(from, to) + 1)
        last.current = id
        setTicked((previous) => {
          const next = new Set(previous)
          for (const item of range) {
            if (checked === true) next.add(item)
            else next.delete(item)
          }
          return next
        })
      }
    })
  }
}
export type RowSelection = ReturnType<typeof useRowSelection>
