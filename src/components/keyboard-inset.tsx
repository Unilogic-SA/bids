"use client"

import { useEffect } from "react"

const TEXT_FIELD = "input, textarea, select, [contenteditable]:not([contenteditable=false])"

/**
 * Keeps bottom sheets and drawers above the on-screen keyboard.
 *
 * iOS Safari opens the keyboard over the page instead of resizing it, so a
 * sheet pinned to the bottom edge ends up behind the keys. While typing, <html>
 * gets `data-keyboard` plus two lengths: `--keyboard-inset`, how far the
 * visible area's bottom sits above the page's, and `--keyboard-height`, how
 * much height the keyboard takes away (larger when Safari has panned the page).
 * On Android the page resizes instead (see `interactiveWidget` in the root
 * layout), so both stay 0.
 *
 * On both, a field inside a sheet that the smaller space hides is scrolled back
 * into view, by the least movement that shows it.
 */
export function KeyboardInset() {
  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const root = document.documentElement
    let frame = 0
    const measure = () => {
      // Pinch zoom also shrinks the visual viewport, so only count it while
      // the page is at normal scale and a text field has focus.
      const typing = document.activeElement?.matches(TEXT_FIELD) && viewport.scale < 1.01
      const height = typing ? Math.max(0, Math.round(window.innerHeight - viewport.height)) : 0
      // Small gaps come from browser toolbars, not the keyboard.
      const open = height > 80
      const inset = open ? Math.max(0, Math.round(height - viewport.offsetTop)) : 0
      root.style.setProperty("--keyboard-inset", `${inset}px`)
      root.style.setProperty("--keyboard-height", `${open ? height : 0}px`)
      root.toggleAttribute("data-keyboard", open)
    }
    // Safari sends a scroll right after a resize, so a frame that still has to
    // bring the field into view keeps that job when it is rescheduled.
    let reveal = false
    const update = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        measure()
        if (reveal) revealField(viewport)
        reveal = false
      })
    }
    const resized = () => {
      reveal = true
      update()
    }
    update()
    viewport.addEventListener("resize", resized)
    viewport.addEventListener("scroll", update)
    document.addEventListener("focusout", update)
    return () => {
      document.removeEventListener("focusout", update)
      cancelAnimationFrame(frame)
      viewport.removeEventListener("resize", resized)
      viewport.removeEventListener("scroll", update)
      root.style.removeProperty("--keyboard-inset")
      root.style.removeProperty("--keyboard-height")
      root.removeAttribute("data-keyboard")
    }
  }, [])
  return null
}

/** Scrolls only the sheet's own scroll area, never the page behind it. */
function revealField(viewport: VisualViewport) {
  const field = document.activeElement
  if (!(field instanceof HTMLElement) || !field.matches(TEXT_FIELD)) return
  const sheet = field.closest<HTMLElement>("[role=dialog]")
  if (!sheet) return
  let area = field.parentElement
  while (area && !(area.scrollHeight > area.clientHeight && /auto|scroll/.test(getComputedStyle(area).overflowY))) {
    if (area === sheet) return
    area = area.parentElement
  }
  if (!area) return
  const gap = 12
  const box = area.getBoundingClientRect()
  const at = field.getBoundingClientRect()
  const top = Math.max(box.top, viewport.offsetTop) + gap
  const bottom = Math.min(box.bottom, viewport.offsetTop + viewport.height) - gap
  // A field taller than the space shows its top.
  if (at.top < top || at.height > bottom - top) area.scrollTop += at.top - top
  else if (at.bottom > bottom) area.scrollTop += at.bottom - bottom
}
