"use client"

import Form from "next/form"
import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import { Suspense, useEffect, useRef, useState } from "react"
import { IconChevronDown, IconExternalLink, IconLogout, IconSearch, IconShieldLock } from "@tabler/icons-react"

import { UserAvatar } from "@/components/account/user-avatar"
import { BrandMark } from "@/components/brand-logo"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Kbd } from "@/components/ui/kbd"
import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { signOutAdmin } from "@/lib/admin/actions"
import { cn } from "@/lib/utils"

export function AdminTopbar({ email }: { email: string }) {
  return (
    <header aria-label="Admin header" className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b bg-card pr-2 pl-4 md:gap-3 md:px-4">
      <SidebarTrigger className="hidden md:inline-flex md:size-9" />
      <Link href="/admin" className="inline-flex items-center gap-2 rounded-md text-sm font-semibold tracking-tight outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:hidden">
        <BrandMark />
        Admin
      </Link>
      <Suspense fallback={<div className="min-w-0 flex-1" />}>
        <AdminSearchBox />
      </Suspense>
      <div className="ml-auto flex shrink-0 items-center">
        <AdminMenu email={email} />
      </div>
    </header>
  )
}

/** Finds anyone or anything from any admin page: requests, people, workspaces and tenders. */
function AdminSearchBox() {
  const pathname = usePathname()
  const params = useSearchParams()
  const input = useRef<HTMLInputElement>(null)
  const [openOn, setOpenOn] = useState<string | null>(null)
  const expanded = openOn === pathname

  useEffect(() => {
    if (expanded) input.current?.focus()
  }, [expanded])
  useEffect(() => {
    const focus = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k" || !(event.metaKey || event.ctrlKey) || !input.current) return
      event.preventDefault()
      input.current.focus()
      input.current.select()
    }
    window.addEventListener("keydown", focus)
    return () => window.removeEventListener("keydown", focus)
  }, [])

  return (
    <>
      <Separator orientation="vertical" className="hidden data-vertical:h-4 data-vertical:self-center md:block" />
      <div className="min-w-0 flex-1 md:hidden" />
      <Button type="button" variant="ghost" size="icon" aria-label="Search admin" aria-expanded={expanded} className="rounded-full md:hidden" onClick={() => setOpenOn(pathname)}>
        <IconSearch />
      </Button>
      <Form
        action="/admin/search"
        role="search"
        aria-label="Search admin"
        onSubmit={() => setOpenOn(null)}
        onKeyDown={(event) => event.key === "Escape" && setOpenOn(null)}
        className={cn("min-w-0 flex-1 md:flex md:max-w-md", expanded ? "absolute inset-0 z-10 flex items-center gap-2 bg-card px-2" : "hidden")}
      >
        <InputGroup className="bg-card dark:bg-input/30">
          <InputGroupAddon>
            <IconSearch />
          </InputGroupAddon>
          <InputGroupInput
            key={pathname === "/admin/search" ? (params.get("q") ?? "") : pathname}
            ref={input}
            name="q"
            type="search"
            aria-label="Search people, requests, workspaces and tenders"
            placeholder="Search people, requests, tenders"
            defaultValue={pathname === "/admin/search" ? (params.get("q") ?? "") : ""}
            maxLength={100}
            autoComplete="off"
            enterKeyHint="search"
            className="text-sm"
          />
          <InputGroupAddon align="inline-end" className="hidden md:flex">
            <Kbd aria-label="Control or Command plus K">⌘ K</Kbd>
          </InputGroupAddon>
        </InputGroup>
        <Button type="button" variant="ghost" className="shrink-0 md:hidden" onClick={() => setOpenOn(null)}>
          Cancel
        </Button>
      </Form>
    </>
  )
}

function AdminMenu({ email }: { email: string }) {
  const item = "min-h-10 gap-2.5 px-2.5 md:min-h-8"
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" aria-label="Admin account menu" className="gap-2 rounded-full px-1 data-[state=open]:bg-muted md:rounded-md md:pr-2 md:pl-1">
          <UserAvatar name={email} className="size-7" fallbackClassName="bg-primary/10 text-xs text-primary" />
          <IconChevronDown className="hidden text-muted-foreground md:block" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} collisionPadding={16} className="w-64 max-w-[calc(100vw-2rem)]">
        <DropdownMenuLabel className="px-2.5 py-2 font-normal">
          <span className="block text-xs text-muted-foreground">Signed in to admin as</span>
          <span className="block truncate text-sm font-medium text-foreground">{email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem asChild className={item}>
            <Link href="/admin/security">
              <IconShieldLock />
              Security
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild className={item}>
            <Link href="/" target="_blank" rel="noopener">
              <IconExternalLink />
              View site
            </Link>
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <form action={signOutAdmin}>
          <DropdownMenuItem asChild className={item}>
            <button type="submit" className="w-full">
              <IconLogout />
              Sign out
            </button>
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
