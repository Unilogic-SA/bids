"use client"

import { useEffect } from "react"

/**
 * iOS Safari opens the keyboard over the page instead of resizing it, so a
 * sheet pinned to the bottom edge ends up behind the keys. This keeps
 * `--keyboard-inset` on <html> set to the height the keyboard covers, and
 * bottom sheets sit on top of it. On Android the page resizes instead
 * (see `interactiveWidget` in the root layout), so the value stays 0.
 */
export function KeyboardInset() {
  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const root = document.documentElement
    let frame = 0
    const update = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        // Pinch zoom also shrinks the visual viewport, so only count it while
        // the page is at normal scale and a text field has focus.
        const typing = document.activeElement?.matches(
          "input, textarea, select, [contenteditable]:not([contenteditable=false])"
        )
        const covered =
          typing && viewport.scale < 1.01
            ? Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop))
            : 0
        // Small gaps come from browser toolbars, not the keyboard.
        root.style.setProperty("--keyboard-inset", covered > 80 ? `${covered}px` : "0px")
      })
    }
    update()
    viewport.addEventListener("resize", update)
    viewport.addEventListener("scroll", update)
    document.addEventListener("focusout", update)
    return () => {
      document.removeEventListener("focusout", update)
      cancelAnimationFrame(frame)
      viewport.removeEventListener("resize", update)
      viewport.removeEventListener("scroll", update)
      root.style.removeProperty("--keyboard-inset")
    }
  }, [])
  return null
}
