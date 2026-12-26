"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { IconBookmark, IconCalendarEvent, IconCompass, IconFileInvoice } from "@tabler/icons-react"

import { useAccount } from "@/components/account/account-provider"
import { useShellMemory } from "./shell-memory"
import { TAB, TabBar, useTabs } from "./tab-bar"
import { requestTabTransition } from "./tab-transition"

// In the order the work happens, as in the sidebar: find a tender, track the
// bid, keep its dates, price it. Quotes is last because a workspace can have it
// off, so the others never move. "Discover" is short for the sidebar's "Discover
// tenders", which doesn't fit a quarter of a small phone.
const TABS = [
  { href: "/", label: "Discover", name: "Discover tenders", icon: IconCompass, match: (path: string) => path === "/" || path === "/tenders" || path.startsWith("/tenders/") },
  { href: "/workspace", label: "Bids", icon: IconBookmark, match: (path: string) => path === "/workspace" },
  { href: "/workspace/calendar", label: "Calendar", icon: IconCalendarEvent, match: (path: string) => path === "/workspace/calendar" },
  { href: "/workspace/quotes", label: "Quotes", icon: IconFileInvoice, match: (path: string) => path === "/workspace/quotes" || path.startsWith("/workspace/quotes/") },
]

/**
 * The phone's main navigation for signed-in people: the sidebar's daily
 * sections, one tap away at the bottom of the screen like an app. Services and
 * Guides are in the account menu there. It steps aside on screens with their
 * own bottom action bar (`data-bottom-bar`) and while a text field has focus,
 * so it never sits on the keyboard.
 */
export function ShellTabBar() {
  const pathname = usePathname()
  const { account } = useAccount()
  const memory = useShellMemory()
  const quotes = account.status === "signed-in" ? Boolean(account.workspace.quotesEnabled) : Boolean(memory?.quotes)
  const tabs = quotes ? TABS : TABS.filter((tab) => tab.href !== "/workspace/quotes")
  const current = tabs.findIndex((tab) => tab.match(pathname))
  const { active, open } = useTabs(current)

  return (
    <TabBar label="Main sections" count={tabs.length} active={active}>
      {tabs.map((tab, index) => (
        <li key={tab.href} className="relative flex flex-1">
          <Link
            href={tab.href}
            aria-label={tab.name}
            aria-current={index === current ? "page" : undefined}
            data-active={index === active || undefined}
            onClick={() => {
              if (index !== current) requestTabTransition()
            }}
            onNavigate={open(index, tab.href)}
            className={TAB}
          >
            <tab.icon aria-hidden="true" />
            {tab.label}
          </Link>
        </li>
      ))}
    </TabBar>
  )
}
