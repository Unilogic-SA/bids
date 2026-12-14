"use client"

import { HEIGHT_KEY } from "./notice-script"
import { parseNotice, type Notice } from "./notice"

/**
 * The notice this browser shows. It comes straight from the database, because
 * most pages are cached for everyone. The last one is kept here with its
 * height, so the next page load has it in place from the start.
 */
const NOTICE_KEY = "openbids:notice"
const CLOSED_KEY = "openbids:notice-closed"
const CHECK_AGAIN_MS = 5 * 60_000

let shown: Notice | null | undefined
let checkedAt = 0
const listeners = new Set<() => void>()

function read(key: string) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    /* Storage can be unavailable; the notice then loads again on each page. */
  }
}

export function setNoticeHeight(height: number) {
  if (height) document.documentElement.style.setProperty("--notice-height", `${height}px`)
  else document.documentElement.style.removeProperty("--notice-height")
  write(HEIGHT_KEY, height ? String(height) : null)
}

function show(notice: Notice | null) {
  shown = notice
  if (!notice) setNoticeHeight(0)
  for (const listener of listeners) listener()
}

export function subscribeNotice(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export function readNotice(): Notice | null {
  if (shown === undefined) {
    try {
      shown = parseNotice(JSON.parse(read(NOTICE_KEY) ?? "null"))
    } catch {
      shown = null
    }
  }
  return shown
}

/** Asks for the current notice, at most once every few minutes. What was shown stays if it can't be reached. */
export async function checkNotice() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key || Date.now() - checkedAt < CHECK_AGAIN_MS) return
  const before = checkedAt
  checkedAt = Date.now()
  try {
    const response = await fetch(`${url}/rest/v1/site_notice?select=kind,message,link,updatedAt:updated_at&enabled=is.true`, { headers: { apikey: key }, cache: "no-store" })
    if (!response.ok) throw new Error("Notice request failed")
    const notice = parseNotice(((await response.json()) as unknown[])[0])
    const next = notice && notice.updatedAt !== read(CLOSED_KEY) ? notice : null
    write(NOTICE_KEY, next && JSON.stringify(next))
    show(next)
  } catch {
    checkedAt = before
  }
}

/** Closed in this browser until admin saves a change. */
export function closeNotice(notice: Notice) {
  write(CLOSED_KEY, notice.updatedAt)
  write(NOTICE_KEY, null)
  show(null)
}
