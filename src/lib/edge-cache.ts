// Rules for the shared edge cache in custom-worker.ts (Cloudflare Worker entry).
// See docs/cloudflare-deployment.md.
//
// Every page cached here renders identical HTML for every visitor: account state
// is loaded in the browser through /api/account/session.

export const EDGE_CACHE_SECONDS = 300

// Discover ("/") and the buyer, industry and province directory pages. Their
// HTML depends on the query string (search, filters, ?page=), so it is part of
// the cache key.
const LISTING_PATH = /^\/(?:tenders\/(?:buyer|industry|province)\/[^/]+)?$/

// Tender detail pages (`/tenders/<ocid>`), not their sub-routes such as
// `/calendar`. Their HTML does not depend on the query string (the `?from=` back
// link is resolved in the browser), so the query is dropped from the cache key
// and every visitor shares one copy per tender.
const TENDER_DETAIL_PATH = /^\/tenders\/(?!buyer$|industry$|province$)[^/]+$/

/**
 * The shared cache key for a request, or `null` when the request must not be
 * served from or stored in the shared cache.
 */
export function getEdgeCacheKey(request: Request): string | null {
  if (request.method !== "GET") return null
  // Client-side navigations fetch React Server Component payloads that vary by
  // router state; never share those.
  if (request.headers.has("rsc") || request.headers.has("next-router-state-tree")) return null
  const url = new URL(request.url)
  if (url.searchParams.has("_rsc")) return null
  if (LISTING_PATH.test(url.pathname)) return url.toString()
  if (TENDER_DETAIL_PATH.test(url.pathname)) return `${url.origin}${url.pathname}`
  return null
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

export function tenderNotFoundResponse() {
  return new Response(
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Tender not found | OpenBids</title></head><body><main><h1>Tender not found</h1><p>This tender link is not valid.</p><p><a href="/">Browse open tenders</a></p></main></body></html>',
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
