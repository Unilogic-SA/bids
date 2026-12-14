"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useState } from "react"
import { IconMenu2 } from "@tabler/icons-react"

import { Drawer, DrawerContent, DrawerDescription, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer"
import { cn } from "@/lib/utils"
import { ADMIN_MORE, ADMIN_TABS, isCurrent } from "./admin-nav"
import { useWaiting, waitingWords } from "./updates"

const TAB =
  "relative flex flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-[11px] leading-none font-medium text-muted-foreground transition-colors duration-200 outline-none select-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [&>svg]:transition-transform [&>svg]:duration-150 active:[&>svg]:scale-90"

/** Admin on a phone: the same floating bar as the app (shell-tab-bar.tsx), with the rest behind "More". */
export function AdminTabBar() {
  const pathname = usePathname()
  const waiting = useWaiting()
  const behindMore = ADMIN_MORE.some((group) => group.items.some((item) => item.waiting && waiting[item.waiting] > 0))
  // Kept per page, so choosing a page closes the sheet.
  const [openOn, setOpenOn] = useState<string | null>(null)
  const found = ADMIN_TABS.findIndex((tab) => isCurrent(pathname, tab.href))
  const active = found < 0 && ADMIN_MORE.some((group) => group.items.some((item) => isCurrent(pathname, item.href))) ? ADMIN_TABS.length : found
  const count = ADMIN_TABS.length + 1

  return (
    <nav
      data-tab-bar
      aria-label="Admin sections"
      className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 mx-auto max-w-md rounded-full border border-border/70 bg-card/90 px-1.5 shadow-lg shadow-gray-900/10 backdrop-blur-md transition-[translate,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none md:hidden [html:has([data-bottom-bar])_&]:hidden print:hidden"
    >
      <ul className="relative flex h-14 items-stretch">
        <li
          aria-hidden="true"
          className={cn("pointer-events-none absolute inset-y-1.5 left-0 flex transition-[translate,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none", active < 0 && "opacity-0")}
          style={{ width: `${100 / count}%`, translate: `${Math.max(active, 0) * 100}% 0` }}
        >
          <span className="flex-1 rounded-full bg-primary/10" />
        </li>
        {ADMIN_TABS.map((tab, index) => {
          const current = index === active
          return (
            <li key={tab.href} className="relative flex flex-1">
              <Link href={tab.href} aria-current={current ? "page" : undefined} className={cn(TAB, current && "text-primary")}>
                <tab.icon className="size-6" stroke={current ? 2 : 1.5} aria-hidden="true" />
                {tab.label}
                {tab.waiting && waiting[tab.waiting] > 0 ? (
                  <>
                    <span className="sr-only">, {waitingWords(tab.waiting, waiting[tab.waiting])}</span>
                    <span
                      aria-hidden="true"
                      className="absolute top-1.5 left-1/2 ml-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground tabular-nums ring-2 ring-card"
                    >
                      {waiting[tab.waiting] > 9 ? "9+" : waiting[tab.waiting]}
                    </span>
                  </>
                ) : null}
              </Link>
            </li>
          )
        })}
        <li className="relative flex flex-1">
          <Drawer open={openOn === pathname} onOpenChange={(open) => setOpenOn(open ? pathname : null)}>
            <DrawerTrigger className={cn(TAB, active === ADMIN_TABS.length && "text-primary")}>
              <IconMenu2 className="size-6" stroke={active === ADMIN_TABS.length ? 2 : 1.5} aria-hidden="true" />
              More
              {behindMore ? (
                <>
                  <span className="sr-only">, something new</span>
                  <span aria-hidden="true" className="absolute top-2 left-1/2 ml-2 size-2 rounded-full bg-primary ring-2 ring-card" />
                </>
              ) : null}
            </DrawerTrigger>
            <DrawerContent>
              <div className="px-4 pt-2 pb-1">
                <DrawerTitle>More</DrawerTitle>
                <DrawerDescription className="sr-only">The rest of admin</DrawerDescription>
              </div>
              <div className="flex flex-col gap-3 overflow-y-auto px-2 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
                {ADMIN_MORE.map((group) => (
                  <section key={group.label} aria-label={group.label}>
                    <h3 className="px-3 pb-1 text-xs font-medium text-muted-foreground">{group.label}</h3>
                    <ul>
                      {group.items.map((item) => {
                        const current = isCurrent(pathname, item.href)
                        return (
                          <li key={item.href}>
                            <Link
                              href={item.href}
                              aria-current={current ? "page" : undefined}
                              onClick={() => setOpenOn(null)}
                              {...(item.newTab ? { target: "_blank", rel: "noopener" } : null)}
                              className={cn("flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50", current && "bg-muted font-medium")}
                            >
                              <item.icon className="size-5 text-muted-foreground" stroke={1.5} aria-hidden="true" />
                              {item.label}
                              {item.waiting && waiting[item.waiting] > 0 ? (
                                <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-medium text-primary-foreground tabular-nums">
                                  <span aria-hidden="true">{waiting[item.waiting] > 99 ? "99+" : waiting[item.waiting]}</span>
                                  <span className="sr-only">, {waitingWords(item.waiting, waiting[item.waiting])}</span>
                                </span>
                              ) : null}
                            </Link>
                          </li>
                        )
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            </DrawerContent>
          </Drawer>
        </li>
      </ul>
    </nav>
  )
}
