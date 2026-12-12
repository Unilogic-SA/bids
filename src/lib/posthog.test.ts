import { test } from "node:test"
import assert from "node:assert/strict"
import type { PostHog } from "posthog-js"
import { flushPostHogQueue, openPostHogQueue, posthog } from "./posthog"

/** A stand-in PostHog that lists what it was asked to do. */
function fakeClient() {
  const calls: unknown[][] = []
  const note = (kind: string) => (...args: unknown[]) => void calls.push([kind, ...args])
  const client = { __loaded: true, capture: note("capture"), captureException: note("captureException"), identify: note("identify"), reset: note("reset") }
  return { client: client as unknown as PostHog, calls }
}
const inBrowser = (run: (window: EventTarget & { posthog?: PostHog }) => void) => {
  const target = new EventTarget()
  Object.defineProperty(globalThis, "window", { value: target, configurable: true })
  try {
    run(target)
  } finally {
    flushPostHogQueue(null)
    Reflect.deleteProperty(globalThis, "window")
  }
}

test("calls made while PostHog downloads are sent in order, with the time they happened", () =>
  inBrowser(() => {
    openPostHogQueue()
    assert.equal(posthog.active, true)
    const before = Date.now()
    posthog.identify("user-1")
    posthog.capture("quote_created", { source: "bid" })
    const after = Date.now()
    const { client, calls } = fakeClient()
    flushPostHogQueue(client)
    assert.deepEqual(calls.map((call) => call[0]), ["identify", "capture"])
    assert.deepEqual(calls[1].slice(1, 3), ["quote_created", { source: "bid" }])
    const at = (calls[1][3] as { timestamp: Date }).timestamp.getTime()
    assert.ok(at >= before && at <= after)
    posthog.reset()
    assert.equal(calls.at(-1)?.[0], "reset")
  }))

test("calls do nothing where PostHog is off or failed to load", () =>
  inBrowser(() => {
    posthog.capture("ignored")
    assert.equal(posthog.active, false)
    openPostHogQueue()
    posthog.capture("dropped")
    flushPostHogQueue(null)
    assert.equal(posthog.active, false)
    const { client, calls } = fakeClient()
    flushPostHogQueue(client)
    assert.deepEqual(calls, [])
  }))

test("an uncaught error from before PostHog loads is still reported, once", () =>
  inBrowser((window) => {
    openPostHogQueue()
    const error = new Error("early")
    window.dispatchEvent(Object.assign(new Event("error"), { error }))
    const { client, calls } = fakeClient()
    flushPostHogQueue(client)
    window.dispatchEvent(Object.assign(new Event("error"), { error }))
    assert.deepEqual(calls, [["captureException", error]])
  }))
