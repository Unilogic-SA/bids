import assert from "node:assert/strict"
import { test } from "node:test"
import { onReturn } from "./on-return"

test("one return to the tab counts once, however many events it fires", (t) => {
  const page = Object.assign(new EventTarget(), { visibilityState: "visible" })
  const browser = new EventTarget()
  const connection = { onLine: true }
  let now = 1_000
  t.mock.method(performance, "now", () => now)
  const before = ["document", "window", "navigator"].map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const)
  const set = (name: string, value: unknown) => Object.defineProperty(globalThis, name, { configurable: true, writable: true, value })
  t.after(() => {
    for (const [name, descriptor] of before)
      if (descriptor) Object.defineProperty(globalThis, name, descriptor)
      else Reflect.deleteProperty(globalThis, name)
  })
  set("document", page)
  set("window", browser)
  set("navigator", connection)

  let calls = 0
  const stop = onReturn(() => { calls++ })
  const comeBack = () => {
    page.dispatchEvent(new Event("visibilitychange"))
    browser.dispatchEvent(new Event("focus"))
  }
  comeBack()
  assert.equal(calls, 1)

  now += 5_000
  comeBack()
  assert.equal(calls, 2)

  // Leaving, or coming back offline, loads nothing and doesn't use up the next return.
  now += 5_000
  page.visibilityState = "hidden"
  page.dispatchEvent(new Event("visibilitychange"))
  page.visibilityState = "visible"
  connection.onLine = false
  comeBack()
  assert.equal(calls, 2)
  connection.onLine = true
  browser.dispatchEvent(new Event("online"))
  assert.equal(calls, 3)

  now += 5_000
  stop()
  comeBack()
  assert.equal(calls, 3)
})
