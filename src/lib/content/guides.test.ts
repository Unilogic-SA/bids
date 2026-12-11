import assert from "node:assert/strict"
import { readdirSync } from "node:fs"
import { test } from "node:test"

import { GUIDE_FILE, guideSchema } from "./guide-schema"
import { GUIDES, parseGuideFiles } from "./guides"
import { readGuideFiles } from "./guide-files"
import { schemaForContentPath } from "./schema"

const guide = (slug: string, related: string[] = []) => ({
  slug,
  title: "A guide",
  description: "What it covers.",
  published: "2026-10-21",
  updated: "2026-10-21",
  sections: [{ title: "First", paragraphs: ["Text."] }],
  related,
})

test("index.json and the guide files match one to one", () => {
  const files = readdirSync("content/guides").filter((name) => name !== "index.json")
  assert.deepEqual(GUIDES.map((g) => `${g.slug}.json`).sort(), files.sort())
  for (const file of files) assert.match(`content/guides/${file}`, GUIDE_FILE)
})

test("the nine guides load in their published order", () => {
  assert.equal(GUIDES.length, 9)
  assert.equal(GUIDES[0].slug, "tender-response-checklist")
  assert.equal(GUIDES.at(-1)?.slug, "bbbee-sworn-affidavit")
})

test("guide files use the guide schema and index.json uses the index schema", () => {
  assert.equal(schemaForContentPath("content/guides/csd-registration.json"), guideSchema)
  assert.notEqual(schemaForContentPath("content/guides/index.json"), guideSchema)
  assert.ok(schemaForContentPath("content/guides/index.json"))
})

test("a guide can't be named index, carry markup or link to a plain http source", () => {
  assert.equal(guideSchema.safeParse(guide("index")).success, false)
  assert.equal(guideSchema.safeParse({ ...guide("a"), title: "<b>Bold</b>" }).success, false)
  assert.equal(guideSchema.safeParse({ ...guide("a"), sources: [{ title: "Source", url: "http://example.gov.za" }] }).success, false)
  assert.equal(guideSchema.safeParse({ ...guide("a"), sources: [{ title: "Source", url: "https://www.gov.za/x" }] }).success, true)
  assert.equal(guideSchema.safeParse({ ...guide("a"), extra: true }).success, false)
})

test("the loader refuses files that disagree with each other", () => {
  assert.deepEqual(parseGuideFiles({ index: { order: ["a", "b"] }, a: guide("a", ["b"]), b: guide("b") }).map((g) => g.slug), ["a", "b"])
  assert.throws(() => parseGuideFiles({ index: { order: ["a", "b"] }, a: guide("a") }), /listed without a file: b/)
  assert.throws(() => parseGuideFiles({ index: { order: ["a"] }, a: guide("a"), b: guide("b") }), /files not listed: b/)
  assert.throws(() => parseGuideFiles({ index: { order: ["a"] }, a: guide("c") }), /has slug "c"/)
  assert.throws(() => parseGuideFiles({ index: { order: ["a"] }, a: guide("a", ["gone"]) }), /doesn't exist: gone/)
  assert.throws(() => parseGuideFiles({ index: { order: ["a", "a"] }, a: guide("a") }), /listed twice/)
})

test("reading from disk finds the index and every guide", () => {
  const files = readGuideFiles()
  assert.ok("index" in files)
  assert.equal(Object.keys(files).length, 10)
})
