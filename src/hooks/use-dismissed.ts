import { useState, useSyncExternalStore } from "react"

const subscribe = (notify: () => void) => {
  window.addEventListener("storage", notify)
  return () => window.removeEventListener("storage", notify)
}

function read(key: string | null) {
  if (!key) return true
  try {
    return window.localStorage.getItem(key) === "1"
  } catch {
    return false
  }
}

/** "Not now" on a setup prompt, kept in this browser. A null key counts as dismissed. */
export function useDismissed(key: string | null) {
  const stored = useSyncExternalStore(subscribe, () => read(key), () => true)
  const [dismissed, setDismissed] = useState<string | null>(null)
  function dismiss() {
    if (!key) return
    setDismissed(key)
    try {
      window.localStorage.setItem(key, "1")
    } catch {
      // Hidden for this visit only.
    }
  }
  return { dismissed: stored || dismissed === key, dismiss }
}
