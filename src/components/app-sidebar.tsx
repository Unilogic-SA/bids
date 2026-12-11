"use client"

import {
  IconChartArea,
  IconCloudUpload,
  IconTypography,
  IconDashboard,
  IconDatabase,
  IconExternalLink,
  IconGavel,
  IconInbox,
  IconHistory,
  IconListDetails,
  IconShieldLock,
} from "@tabler/icons-react"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { BrandMark } from "@/components/brand-logo"
import { NavDocuments } from "@/components/nav-documents"
import { NavMain } from "@/components/nav-main"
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

const navigation = {
  navMain: [
    {
      title: "Operations",
      url: "/admin",
      icon: <IconDashboard />,
    },
    {
      title: "Requests",
      url: "/admin/requests",
      icon: <IconInbox />,
    },
    {
      title: "Site copy",
      url: "/admin/content/copy",
      icon: <IconTypography />,
    },
    {
      title: "Publish",
      url: "/admin/content/publish",
      icon: <IconCloudUpload />,
    },
    {
      title: "Log",
      url: "/admin/log",
      icon: <IconHistory />,
    },
    {
      title: "Security",
      url: "/admin/security",
      icon: <IconShieldLock />,
    },
    {
      title: "Public tenders",
      url: "/",
      icon: <IconGavel />,
    },
  ],
  navSecondary: [
    {
      title: "View site",
      url: "/",
      icon: <IconExternalLink />,
    },
  ],
  documents: [
    {
      name: "Sync activity",
      url: "/admin#sync-activity",
      icon: <IconChartArea />,
    },
    {
      name: "Operations data",
      url: "/admin#operations-data",
      icon: <IconListDetails />,
    },
    {
      name: "Data source & quality",
      url: "/admin#catalog-quality",
      icon: <IconDatabase />,
    },
  ],
}

export function AppSidebar({
  email,
  ...props
}: React.ComponentProps<typeof Sidebar> & { email: string }) {
  const pathname = usePathname()
  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              className="data-[slot=sidebar-menu-button]:p-1.5!"
            >
              <Link href="/admin" aria-label="OpenBids Admin">
                <BrandMark />
                <span className="text-sm font-semibold">OpenBids Admin</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={navigation.navMain.map((item) => ({ ...item, isActive: pathname === item.url }))} />
        <NavDocuments items={navigation.documents} />
        <NavSecondary items={navigation.navSecondary} className="mt-auto" />
      </SidebarContent>
      <SidebarFooter>
        <NavUser
          user={{
            name: "Administrator",
            email,
          }}
        />
      </SidebarFooter>
    </Sidebar>
  )
}
