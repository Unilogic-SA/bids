"use client"

import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from "react"
import { IconAddressBook, IconBell, IconBuilding, IconChevronLeft, IconChevronRight, IconFileInvoice, IconSunMoon, IconUserCircle, IconUsers, IconX } from "@tabler/icons-react"
import { UserAvatar } from "./user-avatar"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { useIsMobile } from "@/hooks/use-mobile"
import { workspaceLabel } from "@/lib/auth/account-state"
import { cn } from "@/lib/utils"
import type { SettingsTab } from "@/components/app-shell/settings-context"
import { ClientsSettings, QuoteSettingsPanel } from "@/components/quotes/quote-settings"
import { useAccount } from "./account-provider"
import { ConfirmDialog } from "./settings/confirm-dialog"
import { SettingsDirtyContext, SettingsNavigateContext } from "./settings/settings-layout"
import { AppearanceSettings } from "./settings/appearance-settings"
import { NotificationSettings } from "./settings/notification-settings"
import { ProfileSettings } from "./settings/profile-settings"
import { TeamSettings } from "./settings/team-settings"
import { WorkspaceSettings } from "./settings/workspace-settings"

type Item = { id: SettingsTab; label: string; hint: string; icon: ComponentType<{ className?: string }> }

const ACCOUNT_ITEMS: Item[] = [
  { id: "profile", label: "Profile", hint: "Name, password and sign-out", icon: IconUserCircle },
  { id: "appearance", label: "Appearance", hint: "Light or dark mode", icon: IconSunMoon },
]
const WORKSPACE_ITEMS: Item[] = [
  { id: "workspace", label: "General", hint: "Name, role and switching", icon: IconBuilding },
  { id: "team", label: "Team", hint: "Members and invitations", icon: IconUsers },
  { id: "notifications", label: "Notifications", hint: "What you’re alerted about here", icon: IconBell },
  { id: "quotes", label: "Quotes", hint: "Business details, pricing and VAT", icon: IconFileInvoice },
  { id: "clients", label: "Clients", hint: "Saved clients for quotes", icon: IconAddressBook },
]
const NAMES: Record<SettingsTab, string> = { profile: "Profile", appearance: "Appearance", workspace: "General", team: "Team", notifications: "Notifications", quotes: "Quotes", clients: "Clients" }


/**
 * Every account and workspace setting in one dialog. Desktop shows a contained
 * sidebar beside the open group; phones show the groups as a list and open
 * each one full screen. Groups keep their drafts while you move between them,
 * and closing with unsaved changes asks first.
 */
export function AccountWorkspaceDialog({
  onClose,
  opener,
  initialTab = "profile",
}: {
  onClose: () => void
  opener: HTMLElement | null
  initialTab?: SettingsTab
}) {
  const { account } = useAccount()
  const mobile = useIsMobile()
  const signedIn = account.status === "signed-in"
  const quotes = signedIn && Boolean(account.workspace.quotesEnabled)
  const workspaceItems = useMemo(() => WORKSPACE_ITEMS.filter((item) => quotes || (item.id !== "quotes" && item.id !== "clients")), [quotes])
  const available = useMemo(() => [...ACCOUNT_ITEMS, ...workspaceItems].map((item) => item.id), [workspaceItems])
  const start = available.includes(initialTab) ? initialTab : "profile"
  const [active, setActive] = useState<SettingsTab>(start)
  // On phones the group list is its own screen; a deep link opens the group directly.
  const [showList, setShowList] = useState(false)
  const [visited, setVisited] = useState<SettingsTab[]>([start])
  const [dirty, setDirty] = useState<Partial<Record<SettingsTab, boolean>>>({})
  const [confirmClose, setConfirmClose] = useState(false)
  const body = useRef<HTMLDivElement>(null)

  const report = useCallback((section: SettingsTab, value: boolean) => {
    setDirty((current) => (Boolean(current[section]) === value ? current : { ...current, [section]: value }))
  }, [])
  const unsaved = available.filter((id) => dirty[id])

  useEffect(() => {
    if (!unsaved.length) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [unsaved.length])

  // A group can disappear (quotes turned off, workspace switched); fall back to Profile.
  const current = available.includes(active) ? active : "profile"

  const open = (id: SettingsTab) => {
    setActive(id)
    setShowList(false)
    setVisited((list) => (list.includes(id) ? list : [...list, id]))
    requestAnimationFrame(() => body.current?.querySelector<HTMLElement>("[data-settings-panel]:not([hidden])")?.focus({ preventScroll: true }))
  }

  const requestClose = () => {
    if (unsaved.length) setConfirmClose(true)
    else onClose()
  }

  if (account.status !== "signed-in") return null
  const name = account.profile.displayName?.trim() || account.user.email
  const companyId = account.workspace.id
  const owner = account.workspace.role === "owner"
  const listScreen = mobile && showList

  const nav = (
    <nav aria-label="Settings" className="space-y-5">
      <NavGroup label="Account" items={ACCOUNT_ITEMS} active={listScreen ? null : current} dirty={dirty} onSelect={open} mobile={mobile} />
      <NavGroup label={workspaceLabel(account.workspace.name)} caption="Workspace" items={workspaceItems} active={listScreen ? null : current} dirty={dirty} onSelect={open} mobile={mobile} />
    </nav>
  )

  return (
    <SettingsDirtyContext.Provider value={report}>
      <SettingsNavigateContext.Provider value={open}>
      <Dialog open onOpenChange={(next) => !next && requestClose()}>
        <DialogContent
          showCloseButton={false}
          phoneSheet={false}
          onOpenAutoFocus={(event) => {
            // Start on the open group, not on the first sidebar link.
            event.preventDefault()
            body.current?.querySelector<HTMLElement>("[data-settings-panel]:not([hidden])")?.focus({ preventScroll: true })
          }}
          onCloseAutoFocus={(event) => {
            if (opener?.isConnected) {
              event.preventDefault()
              opener.focus()
            }
          }}
          className={cn(
            "flex flex-col gap-0 overflow-hidden p-0 text-sm",
            mobile
              ? // Fills the space above the keyboard, like every phone sheet (keyboard-inset.tsx).
                // No transition, or the field is scrolled into view before the screen has shrunk.
                "inset-x-0 top-auto bottom-[var(--keyboard-inset,0px)] h-[calc(100dvh-var(--keyboard-height,0px))] max-h-none w-full transition-none max-w-none translate-x-0 translate-y-0 rounded-none border-0 bg-background shadow-none ring-0 data-open:zoom-in-100 data-open:slide-in-from-bottom-8 data-closed:zoom-out-100 data-closed:slide-out-to-bottom-8"
              : "h-[min(46rem,calc(100dvh-4rem))] max-w-[calc(100%-4rem)] flex-row sm:max-w-[60rem]"
          )}
        >
          {mobile ? (
            <header className="flex h-14 shrink-0 items-center gap-1 border-b bg-card px-2 pt-[env(safe-area-inset-top)]">
              {listScreen ? (
                <DialogTitle className="flex-1 px-2 font-heading text-base font-medium">Settings</DialogTitle>
              ) : (
                <>
                  <Button variant="ghost" size="icon" className="shrink-0" aria-label="All settings" onClick={() => setShowList(true)}>
                    <IconChevronLeft className="size-5" />
                  </Button>
                  <DialogTitle className="flex-1 truncate font-heading text-base font-medium">{NAMES[current]}</DialogTitle>
                </>
              )}
              <DialogClose asChild>
                <Button variant="ghost" size="icon" className="shrink-0" aria-label="Close settings" onClick={(event) => {
                  event.preventDefault()
                  requestClose()
                }}>
                  <IconX className="size-4" />
                </Button>
              </DialogClose>
            </header>
          ) : (
            <aside className="flex w-60 shrink-0 flex-col border-r bg-card">
              <div className="flex items-center gap-2.5 px-4 pt-5 pb-4">
                <UserAvatar name={name} src={account.profile.avatarUrl} className="size-8" fallbackClassName="bg-primary/10 text-xs text-primary" />
                <div className="grid min-w-0">
                  <DialogTitle className="truncate text-sm font-semibold">Settings</DialogTitle>
                  <span className="truncate text-xs text-muted-foreground">{account.user.email}</span>
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">{nav}</div>
            </aside>
          )}
          <DialogDescription className="sr-only">Manage your profile, appearance, your workspace, its team, your notifications and its quote settings.</DialogDescription>

          {listScreen ? (
            <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
              <div className="mb-5 flex items-center gap-3 px-1">
                <UserAvatar name={name} src={account.profile.avatarUrl} className="size-10" fallbackClassName="bg-primary/10 text-sm text-primary" />
                <div className="grid min-w-0">
                  <span className="truncate text-sm font-medium">{account.profile.displayName?.trim() || "Your account"}</span>
                  <span className="truncate text-xs text-muted-foreground">{account.user.email}</span>
                </div>
              </div>
              {nav}
            </div>
          ) : null}

          <div ref={body} key={companyId} className={cn("relative flex min-h-0 min-w-0 flex-1 flex-col", listScreen && "hidden")}>
            {!mobile ? (
              <DialogClose asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="absolute top-4 right-4 z-10 text-muted-foreground"
                  aria-label="Close settings"
                  onClick={(event) => {
                    event.preventDefault()
                    requestClose()
                  }}
                >
                  <IconX />
                </Button>
              </DialogClose>
            ) : null}
            {visited.filter((id) => available.includes(id)).map((id) => (
              <div key={id} data-settings-panel tabIndex={-1} hidden={id !== current} className="flex min-h-0 flex-1 flex-col outline-none">
                {id === "profile" ? <ProfileSettings /> : null}
                {id === "appearance" ? <AppearanceSettings /> : null}
                {id === "workspace" ? <WorkspaceSettings otherChanges={unsaved.some((section) => section !== "workspace")} /> : null}
                {id === "team" ? <TeamSettings /> : null}
                {id === "notifications" ? <NotificationSettings companyId={companyId} /> : null}
                {id === "quotes" ? <QuoteSettingsPanel companyId={companyId} owner={owner} /> : null}
                {id === "clients" ? <ClientsSettings companyId={companyId} /> : null}
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
      </SettingsNavigateContext.Provider>
      <ConfirmDialog
        open={confirmClose}
        title="Discard unsaved changes?"
        description={`You have unsaved changes in ${unsaved.map((id) => NAMES[id]).join(", ")}. Closing settings discards them.`}
        confirm="Discard changes"
        cancel="Keep editing"
        onConfirm={() => {
          setConfirmClose(false)
          onClose()
        }}
        onCancel={() => setConfirmClose(false)}
      />
    </SettingsDirtyContext.Provider>
  )
}

function NavGroup({
  label,
  caption,
  items,
  active,
  dirty,
  onSelect,
  mobile,
}: {
  label: string
  caption?: string
  items: Item[]
  active: SettingsTab | null
  dirty: Partial<Record<SettingsTab, boolean>>
  onSelect: (id: SettingsTab) => void
  mobile: boolean
}) {
  return (
    <div className="space-y-1">
      <p className="truncate px-2 text-xs font-medium tracking-wide text-muted-foreground uppercase" title={caption ? `${caption}: ${label}` : label}>
        {caption ? <span className="sr-only">{caption}: </span> : null}
        {label}
      </p>
      <ul className={cn(mobile ? "divide-y overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10" : "space-y-0.5")}>
        {items.map((item) => {
          const selected = item.id === active
          return (
            <li key={item.id}>
              <Button
                type="button"
                variant="ghost"
                aria-current={selected ? "page" : undefined}
                onClick={() => onSelect(item.id)}
                className={cn(
                  "w-full justify-start gap-2.5 text-left font-normal active:translate-y-0",
                  mobile ? "h-auto min-h-14 rounded-none px-3 text-sm max-md:h-auto" : "rounded-lg px-2.5 text-sm hover:bg-muted",
                  selected && "bg-muted font-medium text-foreground hover:bg-muted"
                )}
              >
                <item.icon className={cn("size-4 shrink-0", !selected && "text-muted-foreground")} />
                <span className="grid min-w-0 flex-1">
                  <span className="truncate">{item.label}</span>
                  {mobile ? <span className="truncate text-xs font-normal text-muted-foreground">{item.hint}</span> : null}
                </span>
                {dirty[item.id] ? (
                  <span className="size-1.5 shrink-0 rounded-full bg-primary" aria-label="Unsaved changes" role="img" />
                ) : null}
                {mobile ? <IconChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" /> : null}
              </Button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
