import assert from "node:assert/strict"
import { test } from "node:test"

import { isCacheableListingRequest, isShareableListingResponse } from "./edge-cache"

const origin = "https://www.openbid.co.za"

test("public listing pages are shared at the edge", () => {
  for (const path of [
    "/",
    "/?q=security&province=gauteng",
    "/tenders/buyer/eskom",
    "/tenders/industry/construction?page=2",
    "/tenders/province/gauteng",
  ]) {
    assert.equal(isCacheableListingRequest(new Request(origin + path)), true, path)
  }
})

test("private, mutable and client-navigation requests are never shared", () => {
  for (const path of [
    "/workspace",
    "/account/update-password",
    "/admin",
    "/sign-in",
    "/api/account/session",
    "/tenders/ocds-abc",
    "/tenders/buyer/eskom/extra",
    "/?_rsc=abc",
  ]) {
    assert.equal(isCacheableListingRequest(new Request(origin + path)), false, path)
  }
  assert.equal(isCacheableListingRequest(new Request(origin + "/", { method: "POST" })), false)
  assert.equal(isCacheableListingRequest(new Request(origin + "/", { headers: { rsc: "1" } })), false)
  assert.equal(
    isCacheableListingRequest(new Request(origin + "/", { headers: { "next-router-state-tree": "x" } })),
    false
  )
})

test("only plain successful HTML without cookies is stored", () => {
  const html = { "content-type": "text/html; charset=utf-8" }
  assert.equal(isShareableListingResponse(new Response("ok", { headers: html })), true)
  assert.equal(isShareableListingResponse(new Response("x", { status: 500, headers: html })), false)
  assert.equal(
    isShareableListingResponse(new Response("x", { headers: { ...html, "set-cookie": "a=b" } })),
    false
  )
  assert.equal(isShareableListingResponse(new Response("{}", { headers: { "content-type": "text/x-component" } })), false)
})
