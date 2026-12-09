"use client"

import { useSyncExternalStore } from "react"
import { THEME_EVENT, THEME_KEY, type Theme } from "@/lib/theme"

function storedTheme(): Theme {
  try {
    return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light"
  } catch {
    return "light"
  }
}

// What the page shows, so the switch stays right even when storage is blocked.
function readTheme(): Theme {
  return document.documentElement.classList.contains("dark") ? "dark" : "light"
}

function applyTheme(theme: Theme) {
  const root = document.documentElement
  // Switch every colour at once rather than letting each transition fade.
  const pause = document.createElement("style")
  pause.textContent = "*,*::before,*::after{transition:none!important}"
  document.head.appendChild(pause)
  root.classList.toggle("dark", theme === "dark")
  root.style.colorScheme = theme === "dark" ? "dark" : ""
  void window.getComputedStyle(root).opacity
  requestAnimationFrame(() => pause.remove())
}

export function setTheme(theme: Theme) {
  try {
    if (theme === "dark") localStorage.setItem(THEME_KEY, "dark")
    else localStorage.removeItem(THEME_KEY)
  } catch {
    // Storage can be blocked; the choice still applies to this page.
  }
  applyTheme(theme)
  window.dispatchEvent(new Event(THEME_EVENT))
}

function subscribe(onChange: () => void) {
  // Another tab changing the theme applies here too.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== THEME_KEY && event.key !== null) return
    applyTheme(storedTheme())
    onChange()
  }
  window.addEventListener("storage", onStorage)
  window.addEventListener(THEME_EVENT, onChange)
  return () => {
    window.removeEventListener("storage", onStorage)
    window.removeEventListener(THEME_EVENT, onChange)
  }
}

/** The theme chosen on this device. */
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, readTheme, () => "light")
}
