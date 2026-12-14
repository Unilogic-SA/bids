"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

import { BrandMark } from "@/components/brand-logo"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar"
import { ADMIN_NAV, ADMIN_SYSTEM_NAV, isCurrent, type AdminNavItem } from "./admin-nav"
import { useWaiting, waitingWords } from "./updates"

/** The app's own sidebar, with admin's sections. Phones use the bottom bar instead. */
export function AdminSidebar() {
  const { isMobile } = useSidebar()
  if (isMobile) return null
  return (
    <Sidebar collapsible="icon" aria-label="Admin navigation">
      <SidebarHeader className="h-14 justify-center border-b border-sidebar-border py-0">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild size="lg" className="h-9 gap-2.5 px-1.5 group-data-[collapsible=icon]:size-8! group-data-[collapsible=icon]:p-1!">
              <Link href="/admin" aria-label="OpenBids admin home">
                <BrandMark className="size-6" />
                <span className="grid min-w-0 flex-1 leading-tight">
                  <span className="truncate text-sm font-semibold tracking-tight">OpenBids</span>
                  <span className="truncate text-xs text-muted-foreground">Admin</span>
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent className="pt-2">
        {ADMIN_NAV.map((group) => (
          <NavGroup key={group.label ?? "main"} {...group} />
        ))}
      </SidebarContent>
      <SidebarFooter className="pb-3">
        <NavGroup items={ADMIN_SYSTEM_NAV} className="p-0" />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}

function NavGroup({ label, items, className }: { label?: string; items: AdminNavItem[]; className?: string }) {
  const pathname = usePathname()
  const waiting = useWaiting()
  return (
    <SidebarGroup className={className}>
      {label ? <SidebarGroupLabel>{label}</SidebarGroupLabel> : null}
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) => {
            const current = isCurrent(pathname, item.href)
            const count = item.waiting ? waiting[item.waiting] : 0
            return (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton asChild isActive={current} tooltip={item.label} className="text-sm data-active:font-medium">
                  <Link href={item.href} aria-current={current ? "page" : undefined} {...(item.newTab ? { target: "_blank", rel: "noopener" } : null)}>
                    <item.icon />
                    <span>{item.label}</span>
                    {item.waiting && count > 0 ? (
                      <>
                        <span className="sr-only">, {waitingWords(item.waiting, count)}</span>
                        <span aria-hidden="true" className="absolute top-1 right-1 hidden size-2 rounded-full bg-primary ring-2 ring-sidebar group-data-[collapsible=icon]:block" />
                      </>
                    ) : null}
                  </Link>
                </SidebarMenuButton>
                {count > 0 ? (
                  <SidebarMenuBadge aria-hidden="true" className="rounded-full bg-primary px-1.5 text-primary-foreground peer-hover/menu-button:text-primary-foreground peer-data-active/menu-button:text-primary-foreground">
                    {count > 99 ? "99+" : count}
                  </SidebarMenuBadge>
                ) : null}
              </SidebarMenuItem>
            )
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}
