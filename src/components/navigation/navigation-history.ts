"use client"

import { usePathname, useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"

/**
 * Remembers, on each browser history entry, which page the visitor was on
 * before it. "Back" can then name and return to that exact page (filters,
 * page number and scroll position included) instead of guessing a parent.
 *
 * The value lives in `history.state`, so it survives reloads and stays
 * correct when moving back and forward: every entry carries its own
 * predecessor, and the browser keeps the entries in order.
 */
const KEY = "__openbidsPrevious"

export type PreviousPage = { href: string; label: string }

// Routes that are entry points rather than places to return to.
const SKIP = /^\/(sign-in|sign-up|forgot-password|auth|join|invitations|account)(\/|$)/

const STATIC_LABELS: Record<string, string> = {
  "/": "Discover tenders",
  "/tenders": "Browse tenders",
  "/guides": "Guides",
  "/services": "Services",
  "/workspace": "Bids",
  "/workspace/calendar": "Calendar",
  "/workspace/quotes": "Quotes",
  "/workspace/services": "Services",
  "/about": "About",
  "/privacy": "Privacy",
  "/terms": "Terms",
}

// The router swaps the document title before it records the new entry, so the
// label of the page being left is read while that page is still showing.
let shown: { pathname: string; label: string } | null = null

function titleLabel() {
  return document.title.replace(/\s+\|\s+OpenBids$/, "").trim() || "previous page"
}

function describeCurrentPage(): PreviousPage | null {
  const { pathname, search } = window.location
  if (SKIP.test(pathname)) return null
  const label = STATIC_LABELS[pathname] ?? (shown?.pathname === pathname ? shown.label : titleLabel())
  return { href: `${pathname}${search}`, label }
}

function withPrevious(data: unknown, previous: PreviousPage | null | undefined) {
  const base = data && typeof data === "object" ? (data as Record<string, unknown>) : {}
  return previous ? { ...base, [KEY]: previous } : base
}

function install() {
  if (typeof window === "undefined") return
  const history = window.history as History & { [KEY]?: true }
  if (history[KEY]) return
  history[KEY] = true

  const push = history.pushState
  const replace = history.replaceState

  // Installed before the Next.js router patches these methods, so router
  // navigations and its own state updates both pass through here.
  history.pushState = function pushState(data, unused, url) {
    const target = url ? new URL(String(url), window.location.href) : null
    const samePage =
      !target || (target.pathname === window.location.pathname && target.search === window.location.search)
    const previous = samePage ? currentPrevious() : describeCurrentPage()
    return push.call(this, withPrevious(data, previous), unused, url)
  }
  history.replaceState = function replaceState(data, unused, url) {
    return replace.call(this, withPrevious(data, currentPrevious()), unused, url)
  }
}

install()

function currentPrevious(): PreviousPage | null {
  const value = (window.history.state as Record<string, unknown> | null)?.[KEY]
  if (!value || typeof value !== "object") return null
  const { href, label } = value as Partial<PreviousPage>
  // Only same-origin paths are ever stored; anything else is ignored.
  if (typeof href !== "string" || !href.startsWith("/") || href.startsWith("//")) return null
  return { href, label: typeof label === "string" && label ? label : "previous page" }
}

/** Notes the label of the page on screen; mount once, in the app shell. */
export function useTrackShownPage() {
  const pathname = usePathname()
  useEffect(() => {
    const note = () => {
      if (window.location.pathname === pathname) shown = { pathname, label: titleLabel() }
    }
    note()
    // Streamed metadata can settle the title shortly after the page renders.
    const timer = window.setTimeout(note, 600)
    return () => window.clearTimeout(timer)
  }, [pathname])
}

/** The page the visitor came from inside OpenBids, or null after a direct visit. */
export function usePreviousPage() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [previous, setPrevious] = useState<PreviousPage | null>(null)
  useEffect(() => {
    // Read after the router has written this entry's history state.
    const read = () => setPrevious(currentPrevious())
    read()
    const frame = requestAnimationFrame(read)
    return () => cancelAnimationFrame(frame)
  }, [pathname, searchParams])
  return previous
}
