"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { IconBook2, IconBookmark, IconBuildingStore, IconCompass, IconFileInvoice } from "@tabler/icons-react"

import { useAccount } from "@/components/account/account-provider"
import { cn } from "@/lib/utils"
import { useShellMemory } from "./shell-memory"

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

  return (
    <nav
      data-tab-bar
      aria-label="Main sections"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm md:hidden [html:has([data-bottom-bar])_&]:hidden print:hidden"
    >
      <ul className="mx-auto flex h-14 max-w-lg items-stretch">
        {tabs.map((tab) => {
          const current = tab.match(pathname)
          return (
            <li key={tab.href} className="flex flex-1">
              <Link
                href={tab.href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "flex flex-1 flex-col items-center justify-center gap-0.5 text-[11px] leading-none font-medium text-muted-foreground transition-colors select-none active:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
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
