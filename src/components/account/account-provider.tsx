"use client"

import { createContext, startTransition, Suspense, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react"
import { usePathname, useSearchParams, useRouter } from "next/navigation"
import { posthog } from "@/lib/posthog"
import type { AccountState, AccountSnapshot } from "@/lib/auth/account-state"
import { accountNavigationRefresh, accountRouteKey, isSameAccountAuthEvent } from "@/lib/auth/account-state"
import { AccountTransition } from "@/lib/auth/account-transition"
import { createAccountSnapshotReader } from "@/lib/auth/snapshot-reader"
import { fetchAgain } from "@/lib/read-again"

const AccountContext = createContext<{ account: AccountState; refreshAccount: (options?: { foreground?: boolean }) => void; registerWorkspaceGuard: (guard: () => Promise<boolean>) => () => void }>({ account: { status: "loading" }, refreshAccount: () => {}, registerWorkspaceGuard: () => () => {} })
export function useAccount() { return useContext(AccountContext) }

// Only the browser follows sign-ins; the check keeps this copy of the library out of the Worker.
const loadAuthClient = () => (typeof window === "undefined" ? null : import("@/lib/supabase/client"))

const NEVER = () => () => {}
const SPACE = { id: "00000000-0000-4000-8000-000000000001", name: "Made-up Workspace", role: "owner" as const, quotesEnabled: true }
const MADE_UP: AccountState = { status: "signed-in", user: { id: "00000000-0000-4000-8000-000000000002", email: "made-up@example.test" }, profile: { displayName: "Made Up", avatarUrl: null }, workspace: SPACE, workspaces: [SPACE], invitationsEnabled: false }

export function AccountProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const [snapshot, setSnapshot] = useState<AccountState>({ status: "loading" })
  // The account belongs to this browser session, not to a page. Route changes
  // preserve the verified shell; identity changes still clear it immediately.
  const account = useSyncExternalStore(NEVER, () => MADE_UP, () => snapshot)
  const workspaceGuards = useRef(new Set<() => Promise<boolean>>())
  const registerWorkspaceGuard = useCallback((guard: () => Promise<boolean>) => { workspaceGuards.current.add(guard); return () => { workspaceGuards.current.delete(guard) } }, [])
  const refreshRef = useRef<(foreground?: boolean) => void>(() => {})
  const navigateRef = useRef<(background: boolean) => void>(() => {})
  const revalidateNavigation = useCallback((background: boolean) => navigateRef.current(background), [])
  const channelRef = useRef<BroadcastChannel | null>(null)
  const identityRef = useRef<string | null>(null)
  const refreshAccount = useCallback((options?: { foreground?: boolean }) => {
    refreshRef.current(Boolean(options?.foreground))
    channelRef.current?.postMessage({ type: "refresh", userId: options?.foreground ? null : identityRef.current })
  }, [])

  useEffect(() => {
    let confirmed: AccountState = { status: "loading" }
    let disposed = false
    let lastBroadcastIdentity: string | null | undefined
    let identifiedUserId: string | null = null
    let answered = false
    const transition = new AccountTransition(state => {
      if (confirmed.status === "signed-in" && state.status === "signed-in" && confirmed.workspace.id !== state.workspace.id && ["/workspace", "/workspace/calendar"].includes(window.location.pathname)) router.replace(window.location.pathname, { scroll: true })
      confirmed = state
      identityRef.current = state.status === "signed-in" ? state.user.id : null
      // Identify once per confirmed sign-in; reset only on leaving an identified session.
      if (posthog.active) {
        if (state.status === "signed-in" && identifiedUserId !== state.user.id) {
          if (identifiedUserId) posthog.reset()
          posthog.identify(state.user.id, { email: state.user.email, ...(state.profile.displayName ? { name: state.profile.displayName } : {}) })
          identifiedUserId = state.user.id
        } else if (state.status === "signed-out" && identifiedUserId) {
          posthog.reset()
          identifiedUserId = null
        }
      }
      // The first answer can arrive before a page's own script has. As an urgent
      // update it made React throw that page away and draw it again, with anything
      // typed; as a transition it waits. Later answers (sign-out, another account)
      // stay urgent.
      if (answered) setSnapshot(state)
      else if (state.status !== "loading") {
        answered = true
        startTransition(() => setSnapshot(state))
      }
      const identity = state.status === "signed-in" ? state.user.id : state.status === "signed-out" ? null : state.status === "unavailable" ? state.user?.id : undefined
      if (identity !== undefined && identity !== lastBroadcastIdentity) {
        lastBroadcastIdentity = identity
        channelRef.current?.postMessage({ type: "refresh", userId: identity })
      }
    }, () => workspaceGuards.current)
    const reader = createAccountSnapshotReader(async signal => {
      const response = await fetchAgain("/api/account/session", { cache: "no-store", credentials: "same-origin", signal })
      if (!response.ok) throw new Error("Account request failed")
      return await response.json() as AccountSnapshot
    }, state => { void transition.accept(state) })
    const refresh = (foreground = false) => reader.refresh({ background: !foreground })
    refreshRef.current = refresh
    navigateRef.current = background => reader.refresh({ background })
    let unsubscribe = () => {}
    // Its own file, fetched once the page is interactive: the account itself
    // comes from the session request below, so nothing on screen waits for it.
    void loadAuthClient()?.then(({ createBrowserAuthClient }) => {
      if (disposed) return
      // Queue work outside Supabase's synchronous callback/lock.
      const subscription = createBrowserAuthClient()?.auth.onAuthStateChange((event, session) => {
        if (event === "INITIAL_SESSION") return
        // Supabase emits SIGNED_IN on refocus too. Only a new identity or
        // explicit sign-out should tear down private drafts and the app shell.
        const background = isSameAccountAuthEvent(event, session?.user.id, confirmed)
        if (!background) reader.refresh()
        else queueMicrotask(() => { if (!disposed) reader.refresh({ background: true }) })
      })
      unsubscribe = () => subscription?.data.subscription.unsubscribe()
    }, () => { /* The session request, focus and other tabs still keep the account current. */ })
    let channel: BroadcastChannel | null = null
    try {
      channel = new BroadcastChannel("openbids-account")
      channel.onmessage = event => {
        const sameUser = event.data?.type === "refresh" && confirmed.status === "signed-in" && event.data.userId === confirmed.user.id
        reader.refresh({ background: sameUser })
      }
      channelRef.current = channel
    } catch { /* Auth SDK events and focus still refresh when channels are unavailable. */ }
    // Focus revalidation preserves drafts for the same account. Auth events
    // and explicit sign-out still clear identity immediately.
    const focus = () => reader.refresh({ background: true })
    window.addEventListener("focus", focus)
    refresh()
    return () => {
      disposed = true
      reader.dispose()
      transition.dispose()
      unsubscribe()
      channel?.close()
      channelRef.current = null
      refreshRef.current = () => {}
      navigateRef.current = () => {}
      window.removeEventListener("focus", focus)
    }
  }, [router])

  return <AccountContext.Provider value={{ account, refreshAccount, registerWorkspaceGuard }}>
    <Suspense fallback={null}><AccountRouteObserver revalidate={revalidateNavigation} /></Suspense>
    {children}
  </AccountContext.Provider>
}

// Keep search-param subscription inside its own boundary, not around the app.
function AccountRouteObserver({ revalidate }: { revalidate: (background: boolean) => void }) {
  const pathname = usePathname()
  const search = useSearchParams()
  const route = accountRouteKey(pathname, search.toString())
  const previous = useRef(route)
  useLayoutEffect(() => {
    const mode = accountNavigationRefresh(previous.current, route)
    previous.current = route
    if (mode !== "none") revalidate(mode === "background")
  }, [route, revalidate])
  return null
}
