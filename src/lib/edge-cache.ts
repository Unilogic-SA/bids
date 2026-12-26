// Rules for the shared edge cache in custom-worker.ts (Cloudflare Worker entry).
// See docs/cloudflare-deployment.md.
import { isHtmlLimitedBot } from "./html-limited-bots"
//
// Every page cached here renders identical HTML for every visitor: account state
// is loaded in the browser through /api/account/session.

// A stored copy younger than this is served as is. An older one is still
// served (stale-while-revalidate), and the page is re-rendered in the
// background so the next visitor gets a fresh copy.
export const EDGE_FRESH_SECONDS = 300

// The longest a copy is kept and served while a fresh one renders. Tender
// detail pages are a third of traffic, but each tender is viewed rarely, so a
// 5-minute lifetime meant only ~4% of views were cache hits (2 December 2026).
export const EDGE_MAX_STALE_SECONDS = { listing: 3600, tender: 6 * 3600 } as const

// Header on stored copies: when the copy was rendered (milliseconds).
export const EDGE_STORED_AT_HEADER = "X-OpenBids-Stored-At"

// Discover ("/"), the buyer, industry and province directory pages, and the
// A to Z buyers list. Their HTML depends on the query string (search, filters,
// ?page=), so it is part of the cache key.
const LISTING_PATH = /^\/(?:tenders\/(?:buyer|industry|province)\/[^/]+|tenders\/buyers)?$/

// Tender detail pages (`/tenders/<ocid>`), not anything below them. Their HTML does not depend on the query string (the `?from=` back
// link is resolved in the browser), so the query is dropped from the cache key
// and every visitor shares one copy per tender.
const TENDER_DETAIL_PATH = /^\/tenders\/(?!buyers?$|industry$|province$)[^/]+$/

/**
 * The shared cache key for a request, or `null` when the request must not be
 * served from or stored in the shared cache.
 */
export function getEdgeCacheKey(request: Request, version?: string): string | null {
  const entry = getEdgeCacheEntry(request, version)
  return entry ? entry.key : null
}

/**
 * The cache key and page kind for a request, or `null` when it must bypass the
 * shared cache. `version` is the Worker deployment: stored HTML points at the
 * deployment's own `/_next/static` files, so copies never outlive it.
 */
export function getEdgeCacheEntry(request: Request, version?: string): { key: string; kind: "listing" | "tender" } | null {
  if (request.method !== "GET") return null
  // Client-side navigations fetch React Server Component payloads that vary by
  // router state; never share those.
  if (request.headers.has("rsc") || request.headers.has("next-router-state-tree")) return null
  const url = new URL(request.url)
  if (url.searchParams.has("_rsc")) return null
  // Crawlers in src/lib/html-limited-bots.ts get metadata in <head>; people
  // get it streamed into the body. Keep one copy of each, so a copy rendered
  // for a person is never served to Googlebot without its canonical.
  const limited = isHtmlLimitedBot(request.headers.get("user-agent"))
  const tag = (key: string) => {
    if (!version && !limited) return key
    const tagged = new URL(key)
    if (version) tagged.searchParams.set("__deployment", version)
    if (limited) tagged.searchParams.set("__html", "limited")
    return tagged.toString()
  }
  if (LISTING_PATH.test(url.pathname)) return { key: tag(url.toString()), kind: "listing" }
  if (TENDER_DETAIL_PATH.test(url.pathname)) return { key: tag(`${url.origin}${url.pathname}`), kind: "tender" }
  return null
}

/** True when a stored copy is old enough to re-render in the background. */
export function needsRefresh(stored: Response, now = Date.now()) {
  const storedAt = Number(stored.headers.get(EDGE_STORED_AT_HEADER))
  return !Number.isFinite(storedAt) || storedAt <= 0 || now - storedAt > EDGE_FRESH_SECONDS * 1000
}

// Matches the Supabase SSR auth cookie, as checked in src/proxy.ts.
function hasAuthCookie(request: Request) {
  return (request.headers.get("cookie") ?? "").split(";").some(part => {
    const name = part.split("=")[0].trim()
    return name.startsWith("sb-") && name.includes("auth-token")
  })
}

/**
 * Every page asks /api/account/session who the visitor is. Without a Supabase
 * auth cookie the answer is always "signed-out", so answer it here instead of
 * starting Next.js (about 180 ms of CPU per call on 2 December 2026).
 */
export function signedOutSessionResponse(request: Request): Response | null {
  if (request.method !== "GET") return null
  if (new URL(request.url).pathname !== "/api/account/session") return null
  if (hasAuthCookie(request)) return null
  return new Response(JSON.stringify({ status: "signed-out" }), {
    headers: {
      "Content-Type": "application/json",
      // Same as ACCOUNT_CACHE_HEADERS in src/lib/auth/session.ts.
      "Cache-Control": "private, no-store",
      "Vary": "Cookie",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
    },
  })
}

/**
 * Next.js labels cached pages `s-maxage=31536000, stale-while-revalidate=2592000`.
 * That is meant for a shared cache that is emptied on deploy, but browsers follow
 * stale-while-revalidate too: for up to 30 days they could show a page, or the
 * data of a prefetched link, from an earlier deploy whose styles and scripts are
 * gone. Pages and their data are therefore always checked before reuse.
 */
export function withBrowserCacheControl(response: Response): Response {
  const contentType = response.headers.get("content-type") ?? ""
  if (!contentType.includes("text/html") && !contentType.includes("text/x-component")) return response
  if (!response.headers.get("cache-control")?.includes("s-maxage")) return response
  const checked = new Response(response.body, response)
  checked.headers.set("Cache-Control", "public, max-age=0, must-revalidate")
  return checked
}

export function isShareableResponse(response: Response) {
  const contentType = response.headers.get("content-type") ?? ""
  return response.status === 200 && !response.headers.has("set-cookie") && contentType.includes("text/html")
}

// Every OCID in the catalogue looks like `ocds-9t57fa-178145` (OCDS publisher
// prefix, then the release number). Anything else under /tenders/<x> is a
// scanner or a mistyped link, and rendering it would cost a full Next.js render
// and possibly a page-cache write for a page that can only be a 404.
const TENDER_OCID = /^ocds-[a-z0-9]+-[A-Za-z0-9._-]{1,64}$/

/**
 * True when the request is for a tender detail page whose OCID cannot exist,
 * so the Worker can answer 404 without running Next.js.
 */
export function isImpossibleTenderPath(request: Request) {
  if (request.method !== "GET" && request.method !== "HEAD") return false
  const { pathname } = new URL(request.url)
  if (!TENDER_DETAIL_PATH.test(pathname)) return false
  let ocid: string
  try {
    ocid = decodeURIComponent(pathname.slice("/tenders/".length))
  } catch {
    return true
  }
  return !TENDER_OCID.test(ocid)
}

/**
 * The tender every impossible address is answered with: a valid OCID that no
 * tender can have, so Next.js renders the app's own "Tender not found" page.
 * The Worker renders it once per deployment and shares that copy.
 */
const TENDER_NOT_FOUND_PATH = "/tenders/ocds-9t57fa-not-found"

/** Without the visitor's cookies or headers: everyone gets this page. */
export function tenderNotFoundRequest(request: Request) {
  return new Request(new URL(TENDER_NOT_FOUND_PATH, request.url).toString(), { headers: { Accept: "text/html" } })
}

export function tenderNotFoundKey(request: Request, deployment?: string) {
  const url = new URL("/tenders/__not-found", request.url)
  if (deployment) url.searchParams.set("__deployment", deployment)
  return url.toString()
}

/** Only a complete 404 page may be shared, never an error or a page with a session. */
export function isTenderNotFoundPage(response: Response) {
  const contentType = response.headers.get("content-type") ?? ""
  return response.status === 404 && !response.headers.has("set-cookie") && contentType.includes("text/html")
}

/** The plain answer for when the styled page can't be rendered. */
export function tenderNotFoundResponse() {
  return new Response(
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Tender not found | OpenBids</title></head><body><main><h1>Tender not found</h1><p>This tender link is not valid.</p><p><a href="/">Discover tenders</a></p></main></body></html>',
    {
      status: 404,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "public, max-age=300",
        "X-Content-Type-Options": "nosniff",
      },
    }
  )
}

/**
 * Crawlers follow Next.js prefetch URLs (`?_rsc=<random>`) as if they were
 * pages, without the `RSC` header a real client navigation sends. Next.js then
 * renders full HTML, but the random value defeats every cache, so each fetch is
 * a full render (about 1 in 2 CPU-limit failures on 30 November 2026). Without
 * the header the parameter changes nothing, so drop it and treat the request as
 * the page itself.
 */
export function withoutStrayRscParam(request: Request): Request {
  if (request.method !== "GET" && request.method !== "HEAD") return request
  if (request.headers.has("rsc") || request.headers.has("next-router-state-tree")) return request
  const url = new URL(request.url)
  if (!url.searchParams.has("_rsc")) return request
  url.searchParams.delete("_rsc")
  return new Request(url.toString(), request)
}
