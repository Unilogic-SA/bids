// Recovery for browser tabs left open across a production deploy.
//
// Each Cloudflare deploy replaces the /_next/static files, and the previous
// build's JavaScript and CSS chunks are no longer served. A tab opened before
// the deploy still runs the old build: the first client-side navigation that
// needs a chunk it has not loaded yet fails with a webpack ChunkLoadError, and
// the visitor lands on the error page (6 December 2026: real visitors hit
// these 404s minutes after each deploy). Server Actions from the old build are
// equally unknown to the new one (HTTP 409 "Server Action unavailable").
//
// Loading the page again fetches the current build, so the error boundaries
// reload once instead of showing the error.

const RELOAD_KEY = "openbids:stale-deployment-reload"
// A second failure on the same page within this window is a real error, not a
// stale tab, so it is shown instead of reloading in a loop.
const RELOAD_GUARD_MS = 60_000

/** True when the error means this tab is running a build that is no longer deployed. */
export function isStaleDeploymentError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false
  const { name, message } = error as { name?: unknown; message?: unknown }
  if (name === "ChunkLoadError") return true
  return typeof message === "string" && /Loading (CSS )?chunk [\w-]+ failed/.test(message)
}

type ReloadStore = Pick<Storage, "getItem" | "setItem">

/**
 * Whether to reload `href` now: not when it was already reloaded for the same
 * reason within the last minute. Records the reload when it says yes.
 */
export function shouldReloadForStaleDeployment(store: ReloadStore | null, href: string, now = Date.now()): boolean {
  try {
    const last = store ? JSON.parse(store.getItem(RELOAD_KEY) ?? "null") : null
    if (last && last.href === href && now - Number(last.at) < RELOAD_GUARD_MS) return false
    store?.setItem(RELOAD_KEY, JSON.stringify({ href, at: now }))
  } catch {
    // Storage can be unavailable (private mode, blocked cookies); one reload is still safe.
  }
  return true
}

/**
 * In an error boundary: reloads the page when `error` comes from a stale
 * deployment, at most once per page per minute. Returns true when reloading.
 */
export function reloadIfStaleDeployment(error: unknown): boolean {
  if (typeof window === "undefined" || !isStaleDeploymentError(error)) return false
  let store: Storage | null = null
  try {
    store = window.sessionStorage
  } catch {
    store = null
  }
  if (!shouldReloadForStaleDeployment(store, window.location.href)) return false
  window.location.reload()
  return true
}
