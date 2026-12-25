"use client"

import { useSyncExternalStore } from "react"

/**
 * How many of the person's services have something new from us. The bell's count
 * request brings it (activity-menu.tsx); the sidebar and the phone's
 * account menu show it next to Services.
 */
let count = 2
const listeners = new Set<() => void>()

export function setServiceUpdates(next: number) {
  if (next === count) return
  count = next
  listeners.forEach((listener) => listener())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
export const useServiceUpdates = () => useSyncExternalStore(subscribe, () => count, () => 0)
