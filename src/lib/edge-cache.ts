// Rules for the shared edge cache in custom-worker.ts (Cloudflare Worker entry).
// See docs/cloudflare-deployment.md.

export const LISTING_CACHE_SECONDS = 300

// Discover ("/") and the buyer, industry and province directory pages, with any
// query string. These render identical HTML for every visitor: account state is
// loaded in the browser through /api/account/session.
const CACHEABLE_PATH = /^\/(?:tenders\/(?:buyer|industry|province)\/[^/]+)?$/

export function isCacheableListingRequest(request: Request) {
  if (request.method !== "GET") return false
  // Client-side navigations fetch React Server Component payloads that vary by
  // router state; never share those.
  if (request.headers.has("rsc") || request.headers.has("next-router-state-tree")) return false
  const url = new URL(request.url)
  if (url.searchParams.has("_rsc")) return false
  return CACHEABLE_PATH.test(url.pathname)
}

export function isShareableListingResponse(response: Response) {
  const contentType = response.headers.get("content-type") ?? ""
  return response.status === 200 && !response.headers.has("set-cookie") && contentType.includes("text/html")
}
