import type { CSSProperties, ReactNode } from "react"

import { AppSidebar } from "@/components/app-sidebar"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"

export function AdminShell({ children, email }: { children: ReactNode; email: string }) {
  return (
    <TooltipProvider>
      <SidebarProvider
        style={
          {
            "--sidebar-width": "calc(var(--spacing) * 68)",
            "--header-height": "calc(var(--spacing) * 14)",
          } as CSSProperties
        }
      >
        {/* Same flat frame as the app shell: a bordered sidebar beside a gray page. */}
        <AppSidebar email={email} />
        <SidebarInset className="bg-gray-50 dark:bg-background">{children}</SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  )
}
