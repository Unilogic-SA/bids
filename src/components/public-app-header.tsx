"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { IconBookmark, IconBook2, IconBuildingStore, IconCompass, IconMenu2, IconX } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Skeleton } from "@/components/ui/skeleton"
import { TooltipProvider } from "@/components/ui/tooltip"
import { AccountMenu } from "@/components/account/account-menu"
import { useAccount } from "@/components/account/account-provider"
import { ActivityMenu } from "@/components/activity/activity-menu"
import { BrandLogo } from "@/components/brand-logo"
import { authPageHref, getSafePublicNextPath } from "@/lib/auth/redirects"

// Surfaces with their own chrome. Every other route gets the header, so a new
// page is never shipped without navigation.
const HEADERLESS_PREFIXES = ["/admin", "/sign-in", "/sign-up", "/invitations", "/join", "/auth"]

export function hidesHeader(pathname: string) {
  return HEADERLESS_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
}

type NavItem = { href: string; label: string; icon: typeof IconCompass; signedInOnly?: boolean }

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Discover", icon: IconCompass },
  { href: "/workspace", label: "Workspace", icon: IconBookmark, signedInOnly: true },
  { href: "/services", label: "Services", icon: IconBuildingStore },
  { href: "/guides", label: "Guides", icon: IconBook2 },
]

function isCurrent(pathname: string, href: string) {
  if (href === "/") return pathname === "/" || pathname === "/tenders" || pathname.startsWith("/tenders/")
  return pathname === href || pathname.startsWith(`${href}/`)
}

// Where the underline last sat. The header remounts on navigation, so this lets
// the underline slide from the previous section to the new one.
let lastUnderline: { left: number; width: number } | null = null

/** A primary underline directly under the current section's label. */
function SectionUnderline({ pathname }: { pathname: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [style, setStyle] = useState<{ left: number; width: number; visible: boolean; animate: boolean } | null>(null)

  useLayoutEffect(() => {
    const nav = ref.current?.parentElement
    const current = nav?.querySelector<HTMLElement>('[aria-current="page"]')
    if (!current) {
      lastUnderline = null
      setStyle(null)
      return
    }
    // Match the label, not the padded hit area.
    const padding = parseFloat(getComputedStyle(current).paddingLeft) || 0
    const target = { left: current.offsetLeft + padding, width: current.offsetWidth - padding * 2 }
    const from = lastUnderline
    if (!from) {
      // First appearance: grow out from the centre of the label.
      setStyle({ ...target, visible: false, animate: false })
    } else {
      setStyle({ ...from, visible: true, animate: false })
    }
    const frame = requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        lastUnderline = target
        setStyle({ ...target, visible: true, animate: true })
      })
    )
    return () => cancelAnimationFrame(frame)
  }, [pathname])

  return (
    <span
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute bottom-1 left-0 h-0.5 origin-center rounded-full bg-primary data-[animate=true]:transition-[transform,width,opacity] data-[animate=true]:duration-300 data-[animate=true]:ease-out motion-reduce:transition-none! dark:bg-sidebar-primary"
      data-animate={style?.animate ?? false}
      style={
        style
          ? {
              width: style.width,
              transform: `translateX(${style.left}px) scaleX(${style.visible ? 1 : 0})`,
              opacity: style.visible ? 1 : 0,
            }
          : { opacity: 0, width: 0 }
      }
    />
  )
}

// One root-layout island persists across navigation, without adding the public
// shell to the independently managed admin and account-entry surfaces.
export function PublicAppHeader() {
  const pathname = usePathname()
  const { account } = useAccount()
  const signedIn =
    account.status === "signed-in" || (account.status === "unavailable" && Boolean(account.user))
  if (hidesHeader(pathname)) return null
  return (
    <AppHeader
      key={`${pathname}:${signedIn}`}
      pathname={pathname}
      signedIn={signedIn}
      loading={account.status === "loading"}
    />
  )
}

function AppHeader({
  pathname,
  signedIn,
  loading,
}: {
  pathname: string
  signedIn: boolean
  loading: boolean
}) {
  const [openMenu, setOpenMenu] = useState<"navigation" | "account" | "activity" | null>(null)
  const navigationOpen = openMenu === "navigation"
  const items = NAV_ITEMS.filter((item) => signedIn || !item.signedInOnly)

  function changeMenu(menu: NonNullable<typeof openMenu>, open: boolean) {
    setOpenMenu((current) => (open ? menu : current === menu ? null : current))
  }

  useEffect(() => {
    // A portalled mobile menu must not remain open when its trigger is hidden.
    const breakpoint = window.matchMedia("(min-width: 768px)")
    const closeMenus = () => setOpenMenu(null)
    breakpoint.addEventListener("change", closeMenus)
    return () => breakpoint.removeEventListener("change", closeMenus)
  }, [])

  return (
    <TooltipProvider delayDuration={300}>
      <header
        aria-label="OpenBids app header"
        className="sticky top-0 z-40 w-full shrink-0 border-b bg-background/90 backdrop-blur supports-backdrop-filter:bg-background/75"
      >
        <div className="mx-auto flex h-12 w-full max-w-7xl items-center gap-6 px-4 md:px-6">
          <BrandLogo onClick={() => setOpenMenu(null)} />

          <nav aria-label="App navigation" className="relative hidden items-center gap-0.5 md:flex">
            {items.map((item) => {
              const current = isCurrent(pathname, item.href)
              return (
                <Button
                  key={item.href}
                  asChild
                  variant="ghost"
                  className="text-muted-foreground hover:text-foreground aria-[current=page]:text-foreground"
                >
                  <Link href={item.href} aria-current={current ? "page" : undefined}>
                    {item.label}
                  </Link>
                </Button>
              )
            })}
            <SectionUnderline pathname={pathname} />
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-1">
            {loading ? (
              <div role="status" aria-label="Loading account" className="flex items-center gap-2">
                <Skeleton className="h-7 w-16" />
                <Skeleton className="size-7 rounded-full" />
              </div>
            ) : signedIn ? (
              <>
                <ActivityMenu
                  open={openMenu === "activity"}
                  onOpenChange={(open) => changeMenu("activity", open)}
                />
                <AccountMenu
                  open={openMenu === "account"}
                  onOpenChange={(open) => changeMenu("account", open)}
                />
              </>
            ) : (
              <div className="flex items-center gap-1.5">
                {(
                  [
                    { path: "/sign-in", label: "Sign in", variant: "ghost" },
                    { path: "/sign-up", label: "Create account", variant: "default" },
                  ] as const
                ).map(({ path, label, variant }) => (
                  <Button key={path} asChild variant={variant} className="h-9 md:h-7">
                    <a
                      href={authPageHref(path, pathname)}
                      onClick={(event) => {
                        // Document navigation captures current filters/hash at the
                        // moment of entry, including same-path Discover updates.
                        event.currentTarget.href = authPageHref(
                          path,
                          getSafePublicNextPath(
                            `${window.location.pathname}${window.location.search}${window.location.hash}`
                          )
                        )
                      }}
                    >
                      {label}
                    </a>
                  </Button>
                ))}
              </div>
            )}
            <DropdownMenu
              modal={false}
              open={navigationOpen}
              onOpenChange={(open) => changeMenu("navigation", open)}
            >
              <DropdownMenuTrigger asChild>
                <Button
                  aria-label={navigationOpen ? "Close navigation" : "Open navigation"}
                  variant="ghost"
                  size="icon"
                  className="size-11 rounded-full data-[state=open]:bg-accent md:hidden"
                >
                  {navigationOpen ? <IconX /> : <IconMenu2 />}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                aria-labelledby={undefined}
                aria-label="App navigation"
                align="end"
                sideOffset={8}
                collisionPadding={16}
                className="w-56 max-w-[calc(100vw-2rem)] md:hidden"
              >
                <DropdownMenuGroup>
                  {items.map((item) => (
                    <DropdownMenuItem
                      key={item.href}
                      asChild
                      className="min-h-11 gap-3 px-3 aria-[current=page]:font-medium aria-[current=page]:text-foreground aria-[current=page]:[&_svg]:text-primary"
                      onSelect={() => setOpenMenu(null)}
                    >
                      <Link
                        href={item.href}
                        aria-current={isCurrent(pathname, item.href) ? "page" : undefined}
                      >
                        <item.icon />
                        {item.label}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>
    </TooltipProvider>
  )
}
