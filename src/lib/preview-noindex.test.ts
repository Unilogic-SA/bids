import assert from "node:assert/strict"
import { test } from "node:test"

import { isPreviewRequest, previewRobotsTxtResponse, withPreviewNoindex } from "./preview-noindex"

test("only workers.dev and local hosts count as previews", () => {
  const is = (url: string) => isPreviewRequest(new Request(url))
  assert.equal(is("https://www.openbid.co.za/tenders"), false)
  assert.equal(is("https://openbid.co.za/"), false)
  assert.equal(is("https://pr-151-openbid.example.workers.dev/tenders"), true)
  assert.equal(is("http://localhost:8787/"), true)
  assert.equal(is("http://127.0.0.1:8787/"), true)
})

test("previews disallow crawling and mark every response noindex", async () => {
  const robots = previewRobotsTxtResponse()
  assert.equal(await robots.text(), "User-agent: *\nDisallow: /\n")

  const html = new Response("<html><head></head></html>", { headers: { "content-type": "text/html" } })
  const marked = withPreviewNoindex(html, undefined)
  assert.equal(marked.headers.get("X-Robots-Tag"), "noindex, nofollow")
  assert.equal(await marked.text(), "<html><head></head></html>")
})

test("HTML robots tags are replaced by one noindex tag", () => {
  const calls: string[] = []
  class FakeRewriter {
    handlers: [string, { element(element: { remove(): void; prepend(content: string): void }): void }][] = []
    on(selector: string, handler: (typeof this.handlers)[number][1]) {
      this.handlers.push([selector, handler])
      return this
    }
    transform(response: Response) {
      for (const [selector, handler] of this.handlers)
        handler.element({
          remove: () => calls.push(`remove ${selector}`),
          prepend: (content) => calls.push(`prepend ${selector} ${content}`),
        })
      return response
    }
  }
  const html = new Response("<html></html>", { headers: { "content-type": "text/html; charset=utf-8" } })
  withPreviewNoindex(html, FakeRewriter)
  assert.deepEqual(calls, [
    'remove meta[name="robots"], meta[name="googlebot"]',
    'prepend head <meta name="robots" content="noindex, nofollow">',
  ])
  calls.length = 0
  withPreviewNoindex(new Response("{}", { headers: { "content-type": "application/json" } }), FakeRewriter)
  assert.deepEqual(calls, [])
})
