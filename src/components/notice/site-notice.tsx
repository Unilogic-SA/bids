"use client"

import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react"

import { checkNotice, closeNotice, readNotice, setNoticeHeight, subscribeNotice } from "@/lib/notice/notice-store"
import { NoticeBar } from "./notice-bar"

const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect

/** The notice set in admin, above the header for everyone. It scrolls away with the page. */
export function SiteNotice() {
  const notice = useSyncExternalStore(subscribeNotice, readNotice, () => null)
  const bar = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const check = () => {
      if (document.visibilityState === "visible") void checkNotice()
    }
    check()
    document.addEventListener("visibilitychange", check)
    return () => document.removeEventListener("visibilitychange", check)
  }, [])

  // The space kept on the next page load, and what a full-height conversation leaves free.
  useBrowserLayoutEffect(() => {
    const element = bar.current
    if (!element) return
    const measure = () => setNoticeHeight(element.offsetHeight)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [notice])

  return (
    <div className="min-h-(--notice-height,0px) shrink-0">
      {notice ? (
        <div ref={bar} role="region" aria-label="Notice">
          <NoticeBar notice={notice} onClose={() => closeNotice(notice)} />
        </div>
      ) : null}
    </div>
  )
}
