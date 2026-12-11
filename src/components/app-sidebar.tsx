"use client"

import {
  IconChartLine,
  IconBook,
  IconBuilding,
  IconPhoto,
  IconCloudUpload,
  IconExternalLink,
  IconFileText,
  IconHistory,
  IconHome,
  IconInbox,
  IconShieldLock,
  IconTypography,
  IconUsers,
} from "@tabler/icons-react"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { BrandMark } from "@/components/brand-logo"
import { NavMain, type NavItem } from "@/components/nav-main"
import { NavSecondary } from "@/components/nav-secondary"
import { NavUser } from "@/components/nav-user"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"

// Pages appear here only once they exist, so no link is dead.
const HOME: NavItem[] = [{ title: "Home", url: "/admin", icon: <IconHome /> }]
const CONTENT: NavItem[] = [
  { title: "Copy", url: "/admin/content/copy", icon: <IconTypography /> },
  { title: "Guides", url: "/admin/content/guides", icon: <IconBook /> },
  { title: "Images", url: "/admin/content/images", icon: <IconPhoto /> },
  { title: "Publish", url: "/admin/content/publish", icon: <IconCloudUpload /> },
]
const OPERATIONS: NavItem[] = [
  { title: "Tenders", url: "/admin/tenders", icon: <IconFileText /> },
  { title: "Requests", url: "/admin/requests", icon: <IconInbox /> },
  { title: "People", url: "/admin/people", icon: <IconUsers /> },
  { title: "Workspaces", url: "/admin/workspaces", icon: <IconBuilding /> },
  { title: "Log", url: "/admin/log", icon: <IconHistory /> },
  { title: "Security", url: "/admin/security", icon: <IconShieldLock /> },
]
const SECONDARY = [
  { title: "View site", url: "/", icon: <IconExternalLink /> },
  { title: "PostHog", url: "https://eu.posthog.com", icon: <IconChartLine />, external: true },
]

function isActive(pathname: string, url: string) {
  return url === "/admin" ? pathname === "/admin" : pathname === url || pathname.startsWith(`${url}/`)
}

export function AppSidebar({ email, ...props }: React.ComponentProps<typeof Sidebar> & { email: string }) {
  const pathname = usePathname()
  const mark = (items: NavItem[]) => items.map((item) => ({ ...item, isActive: isActive(pathname, item.url) }))
  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild className="data-[slot=sidebar-menu-button]:p-1.5!">
              <Link href="/admin" aria-label="OpenBid admin">
                <BrandMark />
                <span className="text-sm font-semibold">OpenBid admin</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={mark(HOME)} />
        <NavMain label="Content" items={mark(CONTENT)} />
        <NavMain label="Operations" items={mark(OPERATIONS)} />
        <NavSecondary items={SECONDARY} className="mt-auto" />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={{ name: "Administrator", email }} />
      </SidebarFooter>
    </Sidebar>
  )
}
