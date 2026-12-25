import assert from "node:assert/strict"
import { test } from "node:test"
import { runInNewContext } from "node:vm"

import { FIRST_LOAD_RECOVERY_SCRIPT, isStaleDeploymentError, shouldReloadForStaleDeployment } from "./stale-deployment"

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

/** Runs the inline script against a page whose script failed, and returns when it would reload. */
async function firstLoad({ status = 404 as number | "offline", readyState = "loading", src = "https://www.openbid.co.za/_next/static/chunks/main.js", store = memoryStore(), now = 1_000 } = {}) {
  const waits: number[] = []
  let failed: (event: unknown) => void = () => undefined
  runInNewContext(FIRST_LOAD_RECOVERY_SCRIPT, {
    addEventListener: (_: string, listener: typeof failed) => void (failed = listener),
    document: { readyState },
    location: { origin: "https://www.openbid.co.za", reload: () => undefined },
    sessionStorage: store,
    Date: { now: () => now },
    fetch: async () => { if (status === "offline") throw new TypeError("Failed to fetch"); return { ok: status === 200, status } },
    setTimeout: (_: unknown, wait: number) => void waits.push(wait)
  })
  // Several files fail together; that is one reload.
  for (let i = 0; i < 3; i++) failed({ target: { tagName: "SCRIPT", src } })
  await new Promise((resolve) => setImmediate(resolve))
  return waits
}

test("a page that opens without its scripts after a deploy reloads, a few times at most", async () => {
  const store = memoryStore()
  const waits = []
  for (let i = 0; i < 5; i++) waits.push(...(await firstLoad({ store, now: 1_000 + i * 5_000 })))
  assert.deepEqual(waits, [1000, 4000, 8000, 15000])
  assert.deepEqual(await firstLoad({ store, now: 120_000 }), [1000])
  // The file has arrived since.
  assert.deepEqual(await firstLoad({ status: 200 }), [1000])
})

test("a first load is left alone when offline, once loaded, on server errors and for other sites' scripts", async () => {
  assert.deepEqual(await firstLoad({ status: "offline" }), [])
  assert.deepEqual(await firstLoad({ status: 503 }), [])
  assert.deepEqual(await firstLoad({ readyState: "complete" }), [])
  assert.deepEqual(await firstLoad({ src: "https://cloud.umami.is/script.js" }), [])
})
