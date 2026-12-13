"use client"

import { useEffect, useSyncExternalStore } from "react"

import { onReturn } from "@/lib/on-return"

/** How many service requests wait for a reply, for the badges in the admin menus. */
let waiting = 0
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
export function setWaitingRequests(next: number) {
  if (next === waiting) return
  waiting = next
  listeners.forEach((listener) => listener())
}
export const useWaitingRequests = () => useSyncExternalStore(subscribe, () => waiting, () => 0)

/** Ask for the number again, such as after a reply. */
const CHANGED = "openbids:admin-requests-changed"
export const requestsChanged = () => window.dispatchEvent(new Event(CHANGED))

const EVERY_MS = 60_000

/** Keeps the number current while admin is open and in view. */
export function useWatchRequests() {
  useEffect(() => {
    let live = true
    const look = async () => {
      if (document.visibilityState !== "visible") return
      try {
        const response = await fetch("/admin/requests/waiting", { cache: "no-store", credentials: "same-origin" })
        const body = response.ok ? ((await response.json()) as { waiting?: number }) : null
        if (live && typeof body?.waiting === "number") setWaitingRequests(body.waiting)
      } catch {
        // The badge keeps its last number.
      }
    }
    const first = window.setTimeout(look, 0)
    const timer = window.setInterval(look, EVERY_MS)
    const stop = onReturn(look)
    window.addEventListener(CHANGED, look)
    return () => {
      live = false
      window.clearTimeout(first)
      window.clearInterval(timer)
      window.removeEventListener(CHANGED, look)
      stop()
    }
  }, [])
}
