// Rules for the shared edge cache in custom-worker.ts (Cloudflare Worker entry).
// See docs/cloudflare-deployment.md.
//
// Every page cached here renders identical HTML for every visitor: account state
// is loaded in the browser through /api/account/session.

export const EDGE_CACHE_SECONDS = 300

// Discover ("/"), Browse ("/tenders") and the buyer, industry and province
// directory pages. Their
// HTML depends on the query string (search, filters, ?page=), so it is part of
// the cache key.
const LISTING_PATH = /^\/(?:tenders(?:\/(?:buyer|industry|province)\/[^/]+)?)?$/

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
