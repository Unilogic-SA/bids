"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { IconBook2, IconBookmark, IconBuildingStore, IconCompass, IconFileInvoice } from "@tabler/icons-react"

import { useAccount } from "@/components/account/account-provider"
import { cn } from "@/lib/utils"
import { useShellMemory } from "./shell-memory"
import { requestTabTransition } from "./tab-transition"

const TABS = [
  { href: "/", label: "Discover", icon: IconCompass, match: (path: string) => path === "/" || path === "/tenders" || path.startsWith("/tenders/") },
  { href: "/workspace", label: "Bids", icon: IconBookmark, match: (path: string) => path === "/workspace" },
  { href: "/workspace/quotes", label: "Quotes", icon: IconFileInvoice, match: (path: string) => path === "/workspace/quotes" || path.startsWith("/workspace/quotes/") },
  { href: "/services", label: "Services", icon: IconBuildingStore, match: (path: string) => path === "/services" || path.startsWith("/services/") },
  { href: "/guides", label: "Guides", icon: IconBook2, match: (path: string) => path === "/guides" || path.startsWith("/guides/") },
]

/**
 * The phone's main navigation for signed-in people: the same sections as the
 * sidebar, one tap away at the bottom of the screen like an app. It steps
 * aside on screens with their own bottom action bar (`data-bottom-bar`), and
 * `--tab-bar` in globals.css keeps page content and floating bars clear of it.
 */
export function ShellTabBar() {
  const pathname = usePathname()
  const { account } = useAccount()
  const memory = useShellMemory()
  const quotes = account.status === "signed-in" ? Boolean(account.workspace.quotesEnabled) : Boolean(memory?.quotes)
  const tabs = quotes ? TABS : TABS.filter((tab) => tab.href !== "/workspace/quotes")
  const active = tabs.findIndex((tab) => tab.match(pathname))

  return (
    <nav
      data-tab-bar
      aria-label="Main sections"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm md:hidden [html:has([data-bottom-bar])_&]:hidden print:hidden"
    >
      <ul className="relative mx-auto flex h-14 max-w-lg items-stretch">
        {/* One highlight that slides to the current tab, so moving between sections reads as one motion. */}
        <li
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-y-0 left-0 flex justify-center pt-1.5 transition-[translate,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
            active < 0 && "opacity-0"
          )}
          style={{ width: `${100 / tabs.length}%`, translate: `${Math.max(active, 0) * 100}% 0` }}
        >
          <span className="h-7 w-14 rounded-full bg-primary/10" />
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
                  "flex flex-1 flex-col items-center justify-center gap-1 text-[11px] leading-none font-medium text-muted-foreground transition-colors duration-200 select-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [&>svg]:transition-transform [&>svg]:duration-150 active:[&>svg]:scale-90",
                  current && "text-primary"
                )}
              >
                <tab.icon className="size-6" stroke={current ? 2 : 1.5} aria-hidden="true" />
                {tab.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
