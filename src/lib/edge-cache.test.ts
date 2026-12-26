import assert from "node:assert/strict"
import { test } from "node:test"

import {
  EDGE_FRESH_SECONDS,
  EDGE_STORED_AT_HEADER,
  getEdgeCacheEntry,
  getEdgeCacheKey,
  isImpossibleTenderPath,
  isShareableResponse,
  needsRefresh,
  signedOutSessionResponse,
  isTenderNotFoundPage,
  tenderNotFoundKey,
  tenderNotFoundRequest,
  tenderNotFoundResponse,
  withBrowserCacheControl,
  withoutStrayRscParam,
} from "./edge-cache"

const origin = "https://www.openbid.co.za"
const key = (path: string, init?: RequestInit) => getEdgeCacheKey(new Request(origin + path, init))

test("public listing pages are shared per full URL, including the query", () => {
  for (const path of [
    "/",
    "/?q=security&province=gauteng",
    "/tenders/buyer/eskom",
    "/tenders/buyers",
    "/tenders/industry/construction?page=2",
    "/tenders/province/gauteng",
  ]) {
    assert.equal(key(path), origin + path, path)
  }
})

test("tender detail pages share one copy per tender, whatever the query", () => {
  assert.equal(key("/tenders/ocds-9t57fa-178145"), origin + "/tenders/ocds-9t57fa-178145")
  assert.equal(
    key("/tenders/ocds-9t57fa-178145?from=%2F%3Fprovince%3Dgauteng"),
    origin + "/tenders/ocds-9t57fa-178145"
  )
  assert.equal(key("/tenders/ocds-9t57fa-178145?utm_source=x"), origin + "/tenders/ocds-9t57fa-178145")
})

test("private, mutable, sub-route and client-navigation requests are never shared", () => {
  for (const path of [
    "/workspace",
    "/account/update-password",
    "/admin",
    "/sign-in",
    "/api/account/session",
    "/api/document-preview?url=x",
    "/tenders",
    "/tenders/buyer",
    "/tenders/ocds-abc/calendar",
    "/tenders/buyer/eskom/extra",
    "/?_rsc=abc",
    "/tenders/ocds-abc?_rsc=abc",
  ]) {
    assert.equal(key(path), null, path)
  }
  assert.equal(key("/", { method: "POST" }), null)
  assert.equal(key("/tenders/ocds-abc", { method: "HEAD" }), null)
  assert.equal(key("/", { headers: { rsc: "1" } }), null)
  assert.equal(key("/tenders/ocds-abc", { headers: { rsc: "1" } }), null)
  assert.equal(key("/", { headers: { "next-router-state-tree": "x" } }), null)
})

test("only plain successful HTML without cookies is stored", () => {
  const html = { "content-type": "text/html; charset=utf-8" }
  assert.equal(isShareableResponse(new Response("ok", { headers: html })), true)
  assert.equal(isShareableResponse(new Response("x", { status: 404, headers: html })), false)
  assert.equal(isShareableResponse(new Response("x", { status: 500, headers: html })), false)
  assert.equal(isShareableResponse(new Response("x", { headers: { ...html, "set-cookie": "a=b" } })), false)
  assert.equal(isShareableResponse(new Response("{}", { headers: { "content-type": "text/x-component" } })), false)
})

test("tender URLs whose OCID cannot exist are answered without Next.js", async () => {
  const impossible = (path: string, init?: RequestInit) => isImpossibleTenderPath(new Request(origin + path, init))
  for (const path of [
    "/tenders/ocds-9t57fa-178145",
    "/tenders/ocds-9t57fa-178145?from=%2F",
    "/tenders/ocds%2D9t57fa%2D178145",
    "/tenders/buyer/eskom",
    "/tenders/buyer",
    "/tenders/buyers",
    "/tenders",
    "/tenders/ocds-9t57fa-178145/calendar",
    "/",
  ]) assert.equal(impossible(path), false, path)
  for (const path of ["/tenders/wp-login", "/tenders/123", "/tenders/ocds-", "/tenders/%E0%A4%A", "/tenders/ocds-9t57fa-1%3Cscript%3E"]) {
    assert.equal(impossible(path), true, path)
  }
  assert.equal(impossible("/tenders/wp-login", { method: "POST" }), false)
  const response = tenderNotFoundResponse()
  assert.equal(response.status, 404)
  assert.match(await response.text(), /noindex/)
})

test("impossible tender links share one styled 404 page per deployment", () => {
  const visit = (path: string) => new Request(origin + path, { headers: { cookie: "sb-x-auth-token=abc" } })
  const render = tenderNotFoundRequest(visit("/tenders/abc?q=1"))
  // The page rendered for them must not itself be an impossible path, or carry the visitor's session.
  assert.equal(isImpossibleTenderPath(render), false)
  assert.equal(render.headers.has("cookie"), false)
  assert.equal(tenderNotFoundKey(visit("/tenders/abc"), "v1"), tenderNotFoundKey(visit("/tenders/x%20y?q=1"), "v1"))
  assert.notEqual(tenderNotFoundKey(visit("/tenders/abc"), "v1"), tenderNotFoundKey(visit("/tenders/abc"), "v2"))

  const page = (status: number, headers: Record<string, string> = {}) => new Response("x", { status, headers: { "Content-Type": "text/html; charset=utf-8", ...headers } })
  assert.equal(isTenderNotFoundPage(page(404)), true)
  assert.equal(isTenderNotFoundPage(page(500)), false)
  assert.equal(isTenderNotFoundPage(page(404, { "Set-Cookie": "a=b" })), false)
})

test("prefetch URLs fetched without the RSC header are served as the page itself", () => {
  const strip = (path: string, init?: RequestInit) => withoutStrayRscParam(new Request(origin + path, init))
  const crawler = strip("/tenders/province/gauteng?page=2&_rsc=Vmj7kaB08s2p30J-")
  assert.equal(crawler.url, origin + "/tenders/province/gauteng?page=2")
  assert.equal(getEdgeCacheKey(crawler), origin + "/tenders/province/gauteng?page=2")
  assert.equal(strip("/?_rsc=abc").url, origin + "/")
  assert.equal(getEdgeCacheKey(strip("/tenders/ocds-9t57fa-178145?_rsc=abc")), origin + "/tenders/ocds-9t57fa-178145")

  // Real client navigations keep the parameter and still bypass the shared cache.
  const navigation = strip("/?_rsc=abc", { headers: { rsc: "1" } })
  assert.equal(navigation.url, origin + "/?_rsc=abc")
  assert.equal(getEdgeCacheKey(navigation), null)
  assert.equal(strip("/?_rsc=abc", { headers: { "next-router-state-tree": "x" } }).url, origin + "/?_rsc=abc")
  assert.equal(strip("/?_rsc=abc", { method: "POST" }).url, origin + "/?_rsc=abc")
})

test("cache keys are scoped to the Worker deployment", () => {
  const request = new Request(origin + "/tenders/ocds-9t57fa-178145?from=%2F")
  assert.deepEqual(getEdgeCacheEntry(request, "v1"), {
    key: origin + "/tenders/ocds-9t57fa-178145?__deployment=v1",
    kind: "tender",
  })
  assert.deepEqual(getEdgeCacheEntry(new Request(origin + "/?q=water"), "v1"), {
    key: origin + "/?q=water&__deployment=v1",
    kind: "listing",
  })
  assert.notEqual(getEdgeCacheKey(request, "v1"), getEdgeCacheKey(request, "v2"))
  assert.equal(getEdgeCacheKey(request), origin + "/tenders/ocds-9t57fa-178145")
})

test("stored copies are refreshed in the background once they are 5 minutes old", () => {
  const now = Date.UTC(2026, 11, 2, 9, 0, 0)
  const stored = (age: number | null) => new Response("x", {
    headers: age === null ? {} : { [EDGE_STORED_AT_HEADER]: String(now - age * 1000) },
  })
  assert.equal(needsRefresh(stored(10), now), false)
  assert.equal(needsRefresh(stored(EDGE_FRESH_SECONDS - 1), now), false)
  assert.equal(needsRefresh(stored(EDGE_FRESH_SECONDS + 1), now), true)
  assert.equal(needsRefresh(stored(null), now), true)
})

test("signed-out visitors get their session answer without Next.js", async () => {
  const session = (init?: RequestInit) => signedOutSessionResponse(new Request(origin + "/api/account/session", init))
  const response = session()
  assert.ok(response)
  assert.deepEqual(await response.json(), { status: "signed-out" })
  assert.equal(response.headers.get("cache-control"), "private, no-store")
  assert.equal(session({ headers: { cookie: "_ga=1; sb-eanhpdxlskwxplglprrt-auth-token=abc" } }), null)
  assert.equal(session({ headers: { cookie: "sb-eanhpdxlskwxplglprrt-auth-token.0=abc" } }), null)
  assert.ok(session({ headers: { cookie: "_ga=1; theme=dark" } }))
  assert.equal(session({ method: "POST" }), null)
  assert.equal(signedOutSessionResponse(new Request(origin + "/api/account")), null)
})

test("crawlers that need metadata in <head> get their own copy", () => {
  const googlebot = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"
  const browser = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
  const request = (ua: string) => new Request(origin + "/tenders/province/gauteng?page=2", { headers: { "user-agent": ua } })
  assert.equal(getEdgeCacheKey(request(browser), "v1"), origin + "/tenders/province/gauteng?page=2&__deployment=v1")
  assert.equal(
    getEdgeCacheKey(request(googlebot), "v1"),
    origin + "/tenders/province/gauteng?page=2&__deployment=v1&__html=limited"
  )
  for (const ua of ["Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; OAI-SearchBot/1.3)", "Claude-User/1.0", "Mozilla/5.0 (compatible; bingbot/2.0)"]) {
    assert.match(getEdgeCacheKey(request(ua), "v1") ?? "", /__html=limited$/, ua)
  }
  assert.equal(
    getEdgeCacheKey(new Request(origin + "/tenders/ocds-9t57fa-178145?from=x", { headers: { "user-agent": googlebot } })),
    origin + "/tenders/ocds-9t57fa-178145?__html=limited"
  )
})

test("browsers check cached pages and their data before reusing them", () => {
  const next = "s-maxage=31536000, stale-while-revalidate=2592000"
  const cacheControl = (type: string, value: string, status = 200) =>
    withBrowserCacheControl(
      new Response("x", { status, headers: { "Content-Type": type, "Cache-Control": value } })
    ).headers.get("cache-control")
  assert.equal(cacheControl("text/html; charset=utf-8", next), "public, max-age=0, must-revalidate")
  assert.equal(cacheControl("text/x-component", next), "public, max-age=0, must-revalidate")
  assert.equal(cacheControl("text/html", next, 404), "public, max-age=0, must-revalidate")
  // Private pages and other files keep what they asked for.
  assert.equal(cacheControl("text/html", "private, no-store"), "private, no-store")
  assert.equal(cacheControl("application/xml", next), next)
})
