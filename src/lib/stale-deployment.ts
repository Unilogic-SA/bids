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

/**
 * The same recovery for a page that is only just opening. For some seconds
 * around a deploy the page and its files can come from different builds, so its
 * scripts are 404s, React never starts and no error boundary can help: the page
 * would stay on its loading state (25 December 2026). This runs inline in the
 * document's head, before those scripts.
 *
 * - Only while the page loads. Later failures are left to the error boundaries,
 *   so nothing typed is lost.
 * - Only when the file really is missing. On a bad connection the page stays as
 *   it is, since it may be readable without its scripts.
 * - At most four times in a minute, a little later each time.
 */
export const FIRST_LOAD_RECOVERY_SCRIPT = `(function(){var asked=false,key="openbids:first-load-reload",waits=[1000,4000,8000,15000];addEventListener("error",function(event){var tag=event.target,url=tag&&(tag.tagName==="SCRIPT"?tag.src:tag.tagName==="LINK"&&tag.rel==="stylesheet"?tag.href:"");if(asked||document.readyState==="complete"||!url||url.indexOf(location.origin+"/_next/static/")!==0)return;asked=true;fetch(url,{method:"HEAD",cache:"no-store"}).then(function(response){if(!response.ok&&response.status!==404)return;var last=null;try{last=JSON.parse(sessionStorage.getItem(key))}catch(e){}var now=Date.now(),count=last&&now-last.at<60000?last.count:0;if(count>=waits.length)return;try{sessionStorage.setItem(key,JSON.stringify({at:count?last.at:now,count:count+1}))}catch(e){return}setTimeout(function(){location.reload()},waits[count])}).catch(function(){})},true)})();`
