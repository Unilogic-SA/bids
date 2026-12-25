"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useState } from "react"
import { IconMenu2 } from "@tabler/icons-react"

import { TAB, TabBar, useTabs } from "@/components/app-shell/tab-bar"
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer"
import { cn } from "@/lib/utils"
import { ADMIN_MORE, ADMIN_TABS, isCurrent } from "./admin-nav"
import { useWaiting, waitingWords } from "./updates"

/** Admin on a phone: the same floating bar as the app, with the rest behind "More". */
export function AdminTabBar() {
  const pathname = usePathname()
  const waiting = useWaiting()
  const behindMore = ADMIN_MORE.some((group) => group.items.some((item) => item.waiting && waiting[item.waiting] > 0))
  // Kept per page, so choosing a page closes the sheet.
  const [openOn, setOpenOn] = useState<string | null>(null)
  const found = ADMIN_TABS.findIndex((tab) => isCurrent(pathname, tab.href))
  const current = found < 0 && ADMIN_MORE.some((group) => group.items.some((item) => isCurrent(pathname, item.href))) ? ADMIN_TABS.length : found
  const { active, open } = useTabs(current)

  return (
    <TabBar label="Admin sections" count={ADMIN_TABS.length + 1} active={active}>
      {ADMIN_TABS.map((tab, index) => (
        <li key={tab.href} className="relative flex flex-1">
          <Link href={tab.href} aria-current={index === current ? "page" : undefined} data-active={index === active || undefined} onNavigate={open(index, tab.href)} className={TAB}>
            <tab.icon aria-hidden="true" />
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
      ))}
      <li className="relative flex flex-1">
        <Drawer open={openOn === pathname} onOpenChange={(open) => setOpenOn(open ? pathname : null)}>
          <DrawerTrigger data-active={active === ADMIN_TABS.length || undefined} className={TAB}>
            <IconMenu2 aria-hidden="true" />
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
    </TabBar>
  )
}
