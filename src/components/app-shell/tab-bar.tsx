"use client"

import { useRouter } from "next/navigation"
import { startTransition, useOptimistic, type ReactNode } from "react"

import { cn } from "@/lib/utils"

/** One tab: an icon over its label, as tall as the highlight behind it. */
export const TAB = cn(
  "relative flex flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-[11px] leading-none font-medium whitespace-nowrap text-muted-foreground outline-none select-none",
  "transition-colors duration-200 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring data-active:text-primary",
  // The icon's lines thicken with the colour rather than jumping to it.
  "[&>svg]:size-5.5 [&>svg]:[stroke-width:1.5] [&>svg]:transition-[scale,stroke-width] [&>svg]:duration-200 active:[&>svg]:scale-90 data-active:[&>svg]:[stroke-width:2] motion-reduce:[&>svg]:transition-none"
)

/**
 * The tab to highlight, and what a tap does. The highlight sets off on the tap
 * instead of waiting for the page. If the visit is replaced or fails, it goes
 * back to the tab the person is on.
 */
export function useTabs(current: number) {
  const router = useRouter()
  const [active, setActive] = useOptimistic(current)
  const open = (index: number, href: string) => (event: { preventDefault: () => void }) => {
    event.preventDefault()
    startTransition(() => {
      setActive(index)
      router.push(href)
    })
  }
  return { active, open }
}

/**
 * The floating pill at the bottom of a phone, for the app and for admin. It is
 * as wide as its tabs need, up to the screen, with the same 4px gap all round
 * the highlight. `--tab-bar` in globals.css keeps page content and the other
 * floating bars clear of it, and slides it away while a text field has focus.
 */
export function TabBar({ label, count, active, children }: { label: string; count: number; active: number; children: ReactNode }) {
  return (
    <nav
      data-tab-bar
      aria-label={label}
      style={{ maxWidth: `${count * 5.25 + 0.5}rem` }}
      className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 mx-auto h-14 rounded-full bg-card/90 p-1 shadow-lg ring-1 shadow-gray-900/10 ring-border backdrop-blur-md transition-[translate,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none md:hidden [html:has([data-bottom-bar])_&]:hidden print:hidden"
    >
      <ul className="relative flex h-full items-stretch">
        {/* One highlight that slides between tabs. It has a layer of its own, so the
            slide stays smooth while the next page renders. On a page without a tab it
            is gone, so it fades in where it's needed and never slides in from another tab. */}
        {active < 0 ? null : (
          <li
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 rounded-full bg-primary/10 transition-[translate,opacity] duration-350 ease-[cubic-bezier(0.32,0.72,0,1)] will-change-[translate] motion-reduce:transition-none starting:opacity-0"
            style={{ width: `${100 / count}%`, translate: `${active * 100}% 0` }}
          />
        )}
        {children}
      </ul>
    </nav>
  )
}
