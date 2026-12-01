import assert from "node:assert/strict"
import { test } from "node:test"

import { getEdgeCacheKey, isImpossibleTenderPath, isShareableResponse, tenderNotFoundResponse } from "./edge-cache"

const origin = "https://www.openbid.co.za"
const key = (path: string, init?: RequestInit) => getEdgeCacheKey(new Request(origin + path, init))

test("public listing pages are shared per full URL, including the query", () => {
  for (const path of [
    "/",
    "/?q=security&province=gauteng",
    "/tenders/buyer/eskom",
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
