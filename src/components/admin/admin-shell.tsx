"use client"

import { useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react"

import { COMPACT_SIDEBAR_QUERY } from "@/components/app-shell/shell-hint"
import { SidebarProvider } from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useTrackShownPage } from "@/components/navigation/navigation-history"
import { AdminSidebar } from "./admin-sidebar"
import { AdminTabBar } from "./admin-tab-bar"
import { AdminTopbar } from "./admin-topbar"
import { useWatchRequests } from "./updates"

const noSubscription = () => () => {}
const readCompact = () => window.matchMedia(COMPACT_SIDEBAR_QUERY).matches

/** The same frame as the signed-in app: sidebar and top bar on a desktop, a bottom bar on a phone. */
export function AdminShell({ children, email, sidebarOpen }: { children: ReactNode; email: string; sidebarOpen: boolean }) {
  const compact = useSyncExternalStore(noSubscription, readCompact, () => false)
  const [open, setOpen] = useState<boolean | null>(null)
  useWatchRequests()
  useTrackShownPage()
  return (
    <TooltipProvider delayDuration={300}>
      <SidebarProvider open={open ?? (sidebarOpen && !compact)} onOpenChange={setOpen} className="min-h-svh flex-1 bg-background" style={{ "--header-height": "3.5rem" } as CSSProperties}>
        <AdminSidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <AdminTopbar email={email} />
          <main className="flex min-w-0 flex-1 flex-col pb-[var(--tab-bar,0px)]">{children}</main>
          <AdminTabBar />
        </div>
      </SidebarProvider>
    </TooltipProvider>
  )
}
