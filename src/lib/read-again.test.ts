import assert from "node:assert/strict"
import { beforeEach, test, type TestContext } from "node:test"
import { fetchAgain, readAgain } from "./read-again"

const connection = { onLine: true }
beforeEach(() => {
  connection.onLine = true
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: connection })
})
const answers = (t: TestContext, ...list: (number | Error)[]) =>
  t.mock.method(globalThis, "fetch", async () => {
    const next = list.shift()
    if (next === undefined) throw new Error("asked too often")
    if (next instanceof Error) throw next
    return new Response(null, { status: next })
  })

test("a 503 or a dropped connection is tried once more", async (t) => {
  let fetch = answers(t, 503, 200)
  assert.equal((await fetchAgain("/x")).status, 200)
  assert.equal(fetch.mock.callCount(), 2)

  fetch = answers(t, new TypeError("Failed to fetch"), 200)
  assert.equal((await fetchAgain("/x")).status, 200)
  assert.equal(fetch.mock.callCount(), 2)
})

test("only once: the second failure is the answer", async (t) => {
  const fetch = answers(t, 503, 503)
  assert.equal((await fetchAgain("/x")).status, 503)
  assert.equal(fetch.mock.callCount(), 2)
  let reads = 0
  await assert.rejects(readAgain(async () => { reads++; throw new Error("down") }), /down/)
  assert.equal(reads, 2)
})

test("other answers are final", async (t) => {
  for (const status of [200, 401, 403, 404, 500]) {
    const fetch = answers(t, status)
    assert.equal((await fetchAgain("/x")).status, status)
    assert.equal(fetch.mock.callCount(), 1)
  }
})

test("no second try once cancelled or offline", async (t) => {
  const controller = new AbortController()
  let fetch = answers(t, 503)
  const read = fetchAgain("/x", { signal: controller.signal })
  setTimeout(() => controller.abort(), 20)
  await assert.rejects(read, { name: "AbortError" })
  assert.equal(fetch.mock.callCount(), 1)

  connection.onLine = false
  fetch = answers(t, 503)
  assert.equal((await fetchAgain("/x")).status, 503)
  assert.equal(fetch.mock.callCount(), 1)
})
