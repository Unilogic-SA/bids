"use client"

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react"

import { useAccount } from "@/components/account/account-provider"
import { greetingName, greetingText, isReturn, pickGreeting } from "@/lib/greeting"
import { cn } from "@/lib/utils"

// When this browser last had the app open and in view, and the line shown last.
const ACTIVE_KEY = "openbids:greeting:active"
const LINE_KEY = "openbids:greeting:line"
const SHOW_MS = 4000
const HEARTBEAT_MS = 60_000

type Shown = { text: string; emoji: string; style: CSSProperties }

function read(key: string) {
  try { return localStorage.getItem(key) } catch { return null }
}
function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    /* Storage can be unavailable; the greeting then shows on each page load at most. */
  }
}

// A greeting never lands on top of an open dialog, sheet or drawer.
const modalOpen = () => Boolean(document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]'))

// Just under the app header, centred over the page column (so it clears the
// sidebar on desktop). Measured at show time, so it follows the header's real
// height and safe area; if the header is scrolled away it sits at the top.
function placement(): CSSProperties {
  const header = document.querySelector<HTMLElement>('header[aria-label="OpenBids app header"]')
  const rect = header?.getBoundingClientRect()
  if (!rect) return { top: "calc(env(safe-area-inset-top) + 4rem)", left: 0, right: 0 }
  const top = rect.bottom > 0 ? `${rect.bottom + 8}px` : "calc(env(safe-area-inset-top) + 0.5rem)"
  return { top, left: rect.left, width: rect.width }
}

/**
 * A short hello in one of South Africa's languages when someone signs in or
 * comes back after half an hour or more. It drops in under the header, stays
 * about four seconds and leaves by itself; a tap or swipe sends it away
 * sooner. It never takes focus or moves the page.
 */
export function ShellGreeting() {
  const { account } = useAccount()
  const signedIn = account.status === "signed-in"
  const name = signedIn ? greetingName(account.profile.displayName) : null
  const nameRef = useRef(name)
  const [shown, setShown] = useState<Shown | null>(null)
  const [leaving, setLeaving] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const start = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => {
    nameRef.current = name
  }, [name])

  const leave = useCallback(() => {
    window.clearTimeout(timer.current)
    setLeaving(true)
    // Unmount even where the exit animation does not run.
    timer.current = window.setTimeout(() => setShown(null), 300)
  }, [])

  const hold = useCallback((ms: number) => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(leave, ms)
  }, [leave])

  // Signing out forgets the last visit, so the next sign-in is greeted.
  useEffect(() => {
    if (account.status === "signed-out") write(ACTIVE_KEY, null)
  }, [account.status])

  useEffect(() => {
    if (!signedIn) return
    const markActive = () => write(ACTIVE_KEY, String(Date.now()))
    const check = () => {
      if (document.visibilityState !== "visible") return
      const now = new Date()
      const last = read(ACTIVE_KEY)
      if (isReturn(now.getTime(), last === null ? null : Number(last)) && !modalOpen()) {
        const line = pickGreeting(now, read(LINE_KEY))
        write(LINE_KEY, line.id)
        setLeaving(false)
        setShown({ text: greetingText(line, nameRef.current, now), emoji: line.emoji, style: placement() })
        hold(SHOW_MS)
      }
      markActive()
    }
    check()
    const onVisibility = () => (document.visibilityState === "visible" ? check() : markActive())
    // The heartbeat also catches a device that slept with the app in view.
    const beat = window.setInterval(check, HEARTBEAT_MS)
    document.addEventListener("visibilitychange", onVisibility)
    window.addEventListener("focus", check)
    window.addEventListener("pagehide", markActive)
    return () => {
      window.clearInterval(beat)
      document.removeEventListener("visibilitychange", onVisibility)
      window.removeEventListener("focus", check)
      window.removeEventListener("pagehide", markActive)
    }
  }, [signedIn, hold])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  // Follow the header if the window is resized while it shows.
  useEffect(() => {
    if (!shown) return
    const onResize = () => setShown((current) => (current ? { ...current, style: placement() } : current))
    window.addEventListener("resize", onResize)
    return () => window.removeEventListener("resize", onResize)
  }, [shown])

  if (!shown) return null

  return (
    <div
      role="status"
      aria-live="polite"
      style={shown.style}
      className="pointer-events-none fixed z-40 flex justify-center px-4 print:hidden"
    >
      <button
        type="button"
        onClick={leave}
        onPointerEnter={(event) => event.pointerType === "mouse" && window.clearTimeout(timer.current)}
        onPointerLeave={(event) => event.pointerType === "mouse" && !leaving && hold(1500)}
        onPointerDown={(event) => (start.current = { x: event.clientX, y: event.clientY })}
        onPointerMove={(event) => {
          const from = start.current
          if (from && Math.hypot(event.clientX - from.x, event.clientY - from.y) > 12) {
            start.current = null
            leave()
          }
        }}
        onPointerUp={() => (start.current = null)}
        onAnimationEnd={() => leaving && setShown(null)}
        className={cn(
          "pointer-events-auto flex h-9 max-w-full touch-none items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-medium text-card-foreground shadow-md select-none",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          leaving
            ? "animate-out fade-out-0 fill-mode-forwards duration-200 motion-safe:slide-out-to-top-2"
            : "animate-in fade-in-0 duration-300 motion-safe:slide-in-from-top-2"
        )}
      >
        <span className="truncate">{shown.text}</span>
        <span aria-hidden="true" className="shrink-0 text-base leading-none">
          {shown.emoji}
        </span>
      </button>
    </div>
  )
}
