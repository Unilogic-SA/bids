"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { IconBookmark, IconBuildingStore, IconCalendarEvent, IconCompass, IconFileInvoice } from "@tabler/icons-react"

import { useAccount } from "@/components/account/account-provider"
import { useServiceUpdates } from "@/components/service-space/updates"
import { cn } from "@/lib/utils"
import { useShellMemory } from "./shell-memory"
import { requestTabTransition } from "./tab-transition"

const TABS = [
  { href: "/", label: "Discover", icon: IconCompass, match: (path: string) => path === "/" || path === "/tenders" || path.startsWith("/tenders/") },
  { href: "/workspace", label: "Bids", icon: IconBookmark, match: (path: string) => path === "/workspace" },
  { href: "/workspace/quotes", label: "Quotes", icon: IconFileInvoice, match: (path: string) => path === "/workspace/quotes" || path.startsWith("/workspace/quotes/") },
  { href: "/workspace/services", label: "Services", icon: IconBuildingStore, match: (path: string) => /^\/(?:workspace\/)?services(?:\/|$)/.test(path), updates: true },
  { href: "/workspace/calendar", label: "Calendar", icon: IconCalendarEvent, match: (path: string) => path === "/workspace/calendar" },
]

/**
 * The phone's main navigation for signed-in people: the same sections as the
 * sidebar, except Guides (in the account menu), one tap away at the bottom of the screen like an app. It steps
 * aside on screens with their own bottom action bar (`data-bottom-bar`) and
 * while a text field has focus, so it never sits on the keyboard. It floats
 * as a rounded bar above the home indicator; `--tab-bar` in globals.css keeps
 * page content and other floating bars clear of it.
 */
export function ShellTabBar() {
  const pathname = usePathname()
  const { account } = useAccount()
  const memory = useShellMemory()
  const quotes = account.status === "signed-in" ? Boolean(account.workspace.quotesEnabled) : Boolean(memory?.quotes)
  const tabs = quotes ? TABS : TABS.filter((tab) => tab.href !== "/workspace/quotes")
  const updates = useServiceUpdates()
  const active = tabs.findIndex((tab) => tab.match(pathname))

  return (
    <nav
      data-tab-bar
      aria-label="Main sections"
      className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 mx-auto max-w-md rounded-full border border-border/70 bg-card/90 px-1.5 shadow-lg shadow-gray-900/10 backdrop-blur-md transition-[translate,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none md:hidden [html:has([data-bottom-bar])_&]:hidden print:hidden"
    >
      <ul className="relative flex h-14 items-stretch">
        {/* One highlight that slides to the current tab, so moving between sections reads as one motion. */}
        <li
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-y-1.5 left-0 flex transition-[translate,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
            active < 0 && "opacity-0"
          )}
          style={{ width: `${100 / tabs.length}%`, translate: `${Math.max(active, 0) * 100}% 0` }}
        >
          <span className="flex-1 rounded-full bg-primary/10" />
        </li>
        {tabs.map((tab, index) => {
          const current = index === active
          return (
            <li key={tab.href} className="relative flex flex-1">
              <Link
                href={tab.href}
                aria-current={current ? "page" : undefined}
                onClick={() => {
                  if (!current) requestTabTransition()
                }}
                className={cn(
                  "flex flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-[11px] leading-none font-medium text-muted-foreground transition-colors duration-200 select-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [&>svg]:transition-transform [&>svg]:duration-150 active:[&>svg]:scale-90",
                  current && "text-primary"
                )}
              >
                <tab.icon className="size-6" stroke={current ? 2 : 1.5} aria-hidden="true" />
                {tab.label}
                {"updates" in tab && updates > 0 ? (
                  <>
                    <span className="sr-only">, {updates} new</span>
                    <span
                      aria-hidden="true"
                      className="absolute top-1.5 left-1/2 ml-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground tabular-nums ring-2 ring-card"
                    >
                      {updates > 9 ? "9+" : updates}
                    </span>
                  </>
                ) : null}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
