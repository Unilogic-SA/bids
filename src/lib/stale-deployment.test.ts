import assert from "node:assert/strict"
import { test } from "node:test"

import { isStaleDeploymentError, shouldReloadForStaleDeployment } from "./stale-deployment"

test("webpack chunk failures from a replaced build are recognised", () => {
  const js = Object.assign(new Error("Loading chunk 7220 failed.\n(error: https://www.openbid.co.za/_next/static/chunks/app/about/page-b4e857bc15d521c7.js)"), {
    name: "ChunkLoadError",
  })
  assert.equal(isStaleDeploymentError(js), true)
  assert.equal(isStaleDeploymentError(new Error("Loading CSS chunk 3185 failed.\n(/_next/static/css/380135e8dff2a955.css)")), true)
})

test("ordinary errors are not treated as a stale deployment", () => {
  for (const error of [new Error("Failed to fetch"), new TypeError("x is undefined"), null, undefined, "ChunkLoadError", { name: 1 }])
    assert.equal(isStaleDeploymentError(error), false)
})

function memoryStore() {
  const values = new Map<string, string>()
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => void values.set(key, value) }
}

test("a page is reloaded once, then the error is shown if it fails again", () => {
  const store = memoryStore()
  const href = "https://www.openbid.co.za/about"
  assert.equal(shouldReloadForStaleDeployment(store, href, 1_000), true)
  assert.equal(shouldReloadForStaleDeployment(store, href, 2_000), false)
  // Another page, or the same page after the guard window, may reload again.
  assert.equal(shouldReloadForStaleDeployment(store, "https://www.openbid.co.za/guides", 3_000), true)
  assert.equal(shouldReloadForStaleDeployment(store, href, 120_000), true)
})

test("reloads still happen when storage is unavailable or corrupt", () => {
  assert.equal(shouldReloadForStaleDeployment(null, "/x"), true)
  const broken = { getItem: () => "{not json", setItem: () => undefined }
  assert.equal(shouldReloadForStaleDeployment(broken, "/x"), true)
})
