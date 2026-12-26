"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useRef, type ReactNode } from "react"
import { useShellMemory } from "./shell-memory"
import { toast } from "sonner"
import {
  IconBook2,
  IconBookmark,
  IconBuildingStore,
  IconCalendarEvent,
  IconCheck,
  IconCompass,
  IconFileInvoice,
  IconMessageHeart,
  IconSelector,
  IconUsers,
} from "@tabler/icons-react"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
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
  SidebarMenuSkeleton,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar"
import { Skeleton } from "@/components/ui/skeleton"
import { useAccount } from "@/components/account/account-provider"
import { useWorkspaceSwitch } from "@/components/account/workspace-selector"
import { BrandMark } from "@/components/brand-logo"
import { workspaceLabel } from "@/lib/auth/account-state"
import { useServiceUpdates } from "@/components/service-space/updates"
import { useOpenSettings } from "./settings-context"

type NavItem = { href: string; label: string; icon: typeof IconCompass; match: (pathname: string) => boolean; updates?: boolean }

const FIND: NavItem[] = [
  {
    href: "/",
    label: "Discover tenders",
    icon: IconCompass,
    match: (path) => path === "/" || path === "/tenders" || path.startsWith("/tenders/"),
  },
]

const WORK: NavItem[] = [
  { href: "/workspace", label: "Bids", icon: IconBookmark, match: (path) => path === "/workspace" },
  { href: "/workspace/calendar", label: "Calendar", icon: IconCalendarEvent, match: (path) => path === "/workspace/calendar" },
  {
    href: "/workspace/quotes",
    label: "Quotes",
    icon: IconFileInvoice,
    match: (path) => path === "/workspace/quotes" || path.startsWith("/workspace/quotes/"),
  },
  {
    href: "/workspace/services",
    label: "Services",
    icon: IconBuildingStore,
    match: (path) => path === "/workspace/services" || /^\/(?:workspace\/)?services(?:\/|$)/.test(path),
    updates: true,
  },
]

const LEARN: NavItem[] = [
  { href: "/guides", label: "Guides", icon: IconBook2, match: (path) => path === "/guides" || path.startsWith("/guides/") },
]

export function ShellSidebar({ loading, onFeedback }: { loading: boolean; onFeedback: (opener: HTMLElement) => void }) {
  const pathname = usePathname()
  const { account } = useAccount()
  const { isMobile } = useSidebar()
  const memory = useShellMemory()
  const quotes = account.status === "signed-in" ? Boolean(account.workspace.quotesEnabled) : Boolean(memory?.quotes)
  // After a full page load the account reloads; the last shell in this browser stands in.
  const steady = loading && Boolean(memory)

  // Phones navigate with the bottom tab bar; the workspace switcher lives in the account menu there.
  if (isMobile) return null

  return (
    <Sidebar collapsible="icon" aria-label="Workspace navigation">
      <SidebarHeader className="h-14 justify-center border-b border-sidebar-border py-0">
        <WorkspaceSwitcher loading={loading} />
      </SidebarHeader>
      <SidebarContent className="pt-2">
        <NavGroup label="Find work" items={FIND} pathname={pathname} />
        {loading && !steady ? (
          <SidebarGroup>
            <SidebarGroupLabel>Workspace</SidebarGroupLabel>
            <SidebarMenu>
              {[0, 1, 2, 3].map((index) => (
                <SidebarMenuItem key={index}>
                  <SidebarMenuSkeleton showIcon />
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroup>
        ) : (
          <NavGroup
            label="Workspace"
            items={quotes ? WORK : WORK.filter((item) => item.href !== "/workspace/quotes")}
            pathname={pathname}
          />
        )}
      </SidebarContent>
      <SidebarFooter className="pb-3">
        <NavGroup items={LEARN} pathname={pathname} className="p-0">
          <SidebarMenuItem>
            <SidebarMenuButton tooltip="Give us feedback" disabled={loading} className="text-sm disabled:opacity-100" onClick={(event) => onFeedback(event.currentTarget)}>
              <IconMessageHeart />
              <span>Give us feedback</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </NavGroup>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}

function NavGroup({
  label,
  items,
  pathname,
  className,
  children,
}: {
  label?: string
  items: NavItem[]
  pathname: string
  className?: string
  children?: ReactNode
}) {
  const updates = useServiceUpdates()
  return (
    <SidebarGroup className={className}>
      {label ? <SidebarGroupLabel>{label}</SidebarGroupLabel> : null}
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) => {
            const current = item.match(pathname)
            return (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton
                  asChild
                  isActive={current}
                  tooltip={item.label}
                  // The current section reads as a gray fill with darker text, as in Preline.
                  className="text-sm data-active:font-medium"
                >
                  <Link href={item.href} aria-current={current ? "page" : undefined}>
                    <item.icon />
                    <span>{item.label}</span>
                    {item.updates && updates > 0 ? <span className="sr-only">, {updates} new</span> : null}
                    {/* Collapsed to icons, a dot stands in for the number. */}
                    {item.updates && updates > 0 ? (
                      <span aria-hidden="true" className="absolute top-1 right-1 hidden size-2 rounded-full bg-primary ring-2 ring-sidebar group-data-[collapsible=icon]:block" />
                    ) : null}
                  </Link>
                </SidebarMenuButton>
                {item.updates && updates > 0 ? (
                  <SidebarMenuBadge aria-hidden="true" className="rounded-full bg-primary px-1.5 text-primary-foreground peer-hover/menu-button:text-primary-foreground peer-data-active/menu-button:text-primary-foreground">
                    {updates > 9 ? "9+" : updates}
                  </SidebarMenuBadge>
                ) : null}
              </SidebarMenuItem>
            )
          })}
          {children}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}

function WorkspaceSwitcher({ loading }: { loading: boolean }) {
  const { account } = useAccount()
  const memory = useShellMemory()
  const { isMobile } = useSidebar()
  const { switchTo, pending, error } = useWorkspaceSwitch((id) => {
    const next = account.status === "signed-in" ? account.workspaces.find((item) => item.id === id) : null
    if (next) toast.success(`Switched to ${workspaceLabel(next.name)}`)
  })
  const openSettings = useOpenSettings()
  const trigger = useRef<HTMLButtonElement>(null)

  if (loading || account.status !== "signed-in") {
    if (memory)
      return (
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              disabled
              aria-label={`Workspace: ${workspaceLabel(memory.workspace)}. Loading`}
              className="h-9 gap-2.5 px-1.5 disabled:opacity-100 group-data-[collapsible=icon]:size-8! group-data-[collapsible=icon]:p-1!"
            >
              <BrandMark className="size-6" />
              <span className="grid min-w-0 flex-1 leading-tight">
                <span className="truncate text-sm font-semibold tracking-tight">{workspaceLabel(memory.workspace)}</span>
                <span className="truncate text-xs text-muted-foreground">{memory.owner ? "Owner" : "Member"}</span>
              </span>
              <IconSelector className="ml-auto text-muted-foreground" />
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      )
    return (
      <SidebarMenu>
        <SidebarMenuItem className="flex h-9 items-center gap-2 px-1.5" role="status" aria-label="Loading workspace">
          <BrandMark className="size-6" />
          <Skeleton className="h-3.5 w-28 group-data-[collapsible=icon]:hidden" />
        </SidebarMenuItem>
      </SidebarMenu>
    )
  }

  const name = workspaceLabel(account.workspace.name)
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              ref={trigger}
              size="lg"
              aria-label={`Workspace: ${name}. Switch or manage workspace`}
              disabled={pending}
              className="h-9 gap-2.5 px-1.5 data-[state=open]:bg-sidebar-accent group-data-[collapsible=icon]:size-8! group-data-[collapsible=icon]:p-1!"
            >
              <BrandMark className="size-6" />
              <span className="grid min-w-0 flex-1 leading-tight">
                <span className="truncate text-sm font-semibold tracking-tight">{name}</span>
                <span className="truncate text-xs text-muted-foreground">
                  {pending ? "Switching…" : account.workspace.role === "owner" ? "Owner" : "Member"}
                </span>
              </span>
              <IconSelector className="ml-auto text-muted-foreground" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            side={isMobile ? "bottom" : "right"}
            sideOffset={isMobile ? 4 : 8}
            collisionPadding={16}
            className="w-64 max-w-[calc(100vw-2rem)]"
          >
            <DropdownMenuLabel className="px-2.5 text-xs text-muted-foreground">Workspaces</DropdownMenuLabel>
            <DropdownMenuGroup>
              {account.workspaces.map((item) => {
                const current = item.id === account.workspace.id
                return (
                  <DropdownMenuItem
                    key={item.id}
                    disabled={pending}
                    onSelect={() => switchTo(item.id)}
                    className="gap-2 px-2.5"
                  >
                    <span className="grid min-w-0 flex-1">
                      <span className="truncate">{workspaceLabel(item.name)}</span>
                      <span className="text-xs text-muted-foreground">{item.role === "owner" ? "Owner" : "Member"}</span>
                    </span>
                    {current ? <IconCheck aria-label="Current workspace" className="text-foreground" /> : null}
                  </DropdownMenuItem>
                )
              })}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => openSettings("team", trigger.current)} className="gap-2 px-2.5">
              <IconUsers />
              Manage team
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {error ? (
          <p role="alert" className="px-2 pt-1 text-xs text-destructive group-data-[collapsible=icon]:hidden">
            {error}
          </p>
        ) : null}
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
