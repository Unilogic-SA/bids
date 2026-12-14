"use client"

import dynamic from "next/dynamic"
import { usePathname } from "next/navigation"
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react"

import { SidebarProvider } from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useAccount } from "@/components/account/account-provider"
import { SiteNotice } from "@/components/notice/site-notice"
import { PublicAppHeader, hidesHeader } from "@/components/public-app-header"
import { cn } from "@/lib/utils"
import { useTrackShownPage } from "@/components/navigation/navigation-history"
import { ShellSidebar } from "./shell-sidebar"
import { ShellTopbar } from "./shell-topbar"
import { ShellTabBar } from "./shell-tab-bar"
import { ShellGreeting } from "./shell-greeting"
import { SettingsContext, isSettingsTab, type SettingsTab } from "./settings-context"
import { COMPACT_SIDEBAR_QUERY, SHELL_HINT_KEY } from "./shell-hint"
import { rememberShell } from "./shell-memory"
import { playTabTransition } from "./tab-transition"

const AccountWorkspaceDialog = dynamic(
  () => import("@/components/account/account-workspace-dialog").then((module) => module.AccountWorkspaceDialog),
  { ssr: false, loading: () => <span role="status" className="sr-only">Opening settings…</span> }
)
const FeedbackDialog = dynamic(() => import("@/components/feedback/feedback-dialog").then((module) => module.FeedbackDialog), { ssr: false })

// A full-height conversation starts below the top bar, and below the notice when there is one.
const CHAT_TOP = { "--chat-top": "calc(3.5rem + var(--notice-height, 0px))" } as CSSProperties

const noSubscription = () => () => {}
// Set before first paint by the inline script in the root layout, from the
// last confirmed session in this browser. The server never knows it, because
// public pages are cached at the edge for everyone.
const readHint = () => document.documentElement.dataset.shell === "app"
const readSidebarOpen = () =>
  !/(?:^|;\s*)sidebar_state=false/.test(document.cookie) &&
  !window.matchMedia(COMPACT_SIDEBAR_QUERY).matches

/**
 * Signed-in people get the workspace shell: a collapsible sidebar, a top bar
 * and the page inside a framed panel. Everyone else keeps the public header.
 * Pages always render in the same position, so resolving the account never
 * remounts them.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const { account } = useAccount()
  const hinted = useSyncExternalStore(noSubscription, readHint, () => false)
  const cookieOpen = useSyncExternalStore(noSubscription, readSidebarOpen, () => true)
  const [openOverride, setOpenOverride] = useState<boolean | null>(null)
  const [settings, setSettings] = useState<{ tab: SettingsTab; opener: HTMLElement | null } | null>(null)
  // Once opened it stays mounted, so words typed and not sent are there the next time.
  const [feedback, setFeedback] = useState<{ open: boolean; opener: HTMLElement | null } | null>(null)
  const signedIn = account.status === "signed-in"
  const app = signedIn || (account.status === "loading" && hinted)
  const content = useRef<HTMLDivElement>(null)
  useTrackShownPage()

  // A tab bar tap fades the new section in once its route renders.
  useEffect(() => playTabTransition(content.current), [pathname])

  useEffect(() => {
    const root = document.documentElement
    if (account.status === "loading") return
    if (signedIn) root.dataset.shell = "app"
    else delete root.dataset.shell
    try {
      if (signedIn) localStorage.setItem(SHELL_HINT_KEY, "app")
      else if (account.status === "signed-out") localStorage.removeItem(SHELL_HINT_KEY)
    } catch {
      /* Storage can be unavailable; the shell then appears once the account loads. */
    }
  }, [account.status, signedIn])

  // What the shell shows, kept in this browser so a full page load draws it at once.
  const memory =
    account.status === "signed-in"
      ? JSON.stringify([account.workspace.name, account.workspace.role === "owner", Boolean(account.workspace.quotesEnabled), account.profile.displayName?.trim() || account.user.email, account.profile.avatarUrl])
      : account.status === "signed-out"
        ? "out"
        : null
  useEffect(() => {
    if (!memory) return
    if (memory === "out") return rememberShell(null)
    const [workspace, owner, quotes, name, avatar] = JSON.parse(memory) as [string | null, boolean, boolean, string, string | null]
    rememberShell({ workspace: workspace || "", owner, quotes, name, avatar })
  }, [memory])

  const openSettings = useCallback((tab: SettingsTab, opener: HTMLElement | null) => setSettings({ tab, opener }), [])

  const openFeedback = useCallback((opener: HTMLElement | null) => setFeedback({ open: true, opener }), [])

  // `?settings=<group>` opens the settings dialog, so old links and emails land in the right place.
  useEffect(() => {
    if (!signedIn) return
    const frame = requestAnimationFrame(() => {
      const url = new URL(window.location.href)
      const tab = url.searchParams.get("settings")
      if (!tab) return
      url.searchParams.delete("settings")
      window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`)
      if (isSettingsTab(tab)) openSettings(tab, null)
    })
    return () => cancelAnimationFrame(frame)
  }, [pathname, signedIn, openSettings])

  if (hidesHeader(pathname)) return children

  return (
    <SettingsContext.Provider value={openSettings}>
      <TooltipProvider delayDuration={300}>
        <SidebarProvider
          open={openOverride ?? cookieOpen}
          onOpenChange={setOpenOverride}
          className="min-h-svh flex-1 [html[data-shell=app]_&]:bg-background"
        >
          {app ? (
            <ShellSidebar loading={!signedIn} onFeedback={openFeedback} />
          ) : (
            // Reserves the sidebar before hydration for people who were signed in.
            <div
              aria-hidden="true"
              className="hidden w-(--sidebar-width) shrink-0 border-r bg-sidebar md:[html[data-shell=app]_&]:block [html[data-sidebar=collapsed]_&]:w-(--sidebar-width-icon)"
            />
          )}
          <div className="flex min-w-0 flex-1 flex-col" style={CHAT_TOP}>
            <SiteNotice />
            {app ? <ShellTopbar onFeedback={openFeedback} /> : <PublicAppHeader />}
            <div
              ref={content}
              className={cn(
                "flex min-w-0 flex-1 flex-col pb-[var(--tab-bar,0px)]",
                "[html[data-shell=app]_&]:bg-background"
              )}
            >
              {children}
            </div>
            {app ? <ShellTabBar /> : null}
            <ShellGreeting />
          </div>
        </SidebarProvider>
      </TooltipProvider>
      {settings && signedIn ? (
        <AccountWorkspaceDialog initialTab={settings.tab} opener={settings.opener} onClose={() => setSettings(null)} />
      ) : null}
      {feedback && signedIn ? (
        <FeedbackDialog open={feedback.open} opener={feedback.opener} onClose={() => setFeedback((current) => current && { ...current, open: false })} />
      ) : null}
    </SettingsContext.Provider>
  )
}
