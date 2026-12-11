import assert from "node:assert/strict"
import { test } from "node:test"

import { EMPTY_GUIDE_FORM, formFromGuide, guideFromForm, slugProblem } from "./guide-form"
import { createGuideHandler, serializeGuide, serializeGuideIndex, type GuideDraftValue } from "./guide-handler"
import { guideSchema, type Guide } from "./guide-schema"
import { GUIDES } from "./guides"
import { planPublish, type ContentDraft, type MainFile } from "./publish-plan"
import { readFileSync } from "node:fs"

const handler = createGuideHandler(() => "2026-12-12")

const guide = (slug: string, overrides: Partial<Guide> = {}): Guide => ({
  slug,
  title: `Guide ${slug}`,
  description: "What it covers.",
  published: "2026-10-21",
  updated: "2026-10-21",
  sections: [{ title: "First", paragraphs: ["Text."] }],
  related: [],
  ...overrides,
})

const draft = (key: string, value: GuideDraftValue): ContentDraft => ({ id: key, kind: "guide", key, value, baseSha: null, updatedAt: "2026-12-12T08:00:00Z" })

const mainWith = (guides: Guide[]) =>
  new Map<string, MainFile>([
    ["content/guides/index.json", { sha: "i", text: serializeGuideIndex({ order: guides.map((g) => g.slug) }) }],
    ...guides.map((g) => [`content/guides/${g.slug}.json`, { sha: g.slug, text: serializeGuide(g) }] as [string, MainFile]),
  ])

test("every guide file on disk is already in the form a publish writes", () => {
  for (const g of GUIDES) assert.equal(readFileSync(`content/guides/${g.slug}.json`, "utf8"), serializeGuide(g), g.slug)
})

test("editing a guide changes only its own file and sets the updated date", () => {
  const a = guide("a")
  const plan = planPublish([draft("a", { guide: { ...a, title: "Better title" }, base: a })], [handler], mainWith([a, guide("b")]))
  assert.ok(plan.ok)
  assert.deepEqual(plan.changes.map((change) => change.path), ["content/guides/a.json"])
  const written = guideSchema.parse(JSON.parse((plan.changes[0] as { content: string }).content))
  assert.equal(written.title, "Better title")
  assert.equal(written.updated, "2026-12-12")
  assert.equal(written.published, "2026-10-21")
})

test("a new guide adds exactly one file and one index entry", () => {
  const plan = planPublish([draft("c", { guide: guide("c", { related: ["a"] }), base: null })], [handler], mainWith([guide("a")]))
  assert.ok(plan.ok)
  assert.deepEqual(plan.changes.map((change) => change.path), ["content/guides/c.json", "content/guides/index.json"])
  const index = JSON.parse((plan.changes[1] as { content: string }).content)
  assert.deepEqual(index.order, ["a", "c"])
  const written = guideSchema.parse(JSON.parse((plan.changes[0] as { content: string }).content))
  assert.equal(written.published, "2026-12-12")
})

test("two new guides in one publish don't conflict over the index", () => {
  const plan = planPublish(
    [draft("c", { guide: guide("c"), base: null }), draft("d", { guide: guide("d"), base: null })],
    [handler],
    mainWith([guide("a")])
  )
  assert.ok(plan.ok)
  assert.equal(plan.changes.filter((change) => change.path === "content/guides/index.json").length, 1)
})

test("taking a guide off deletes its file and its index entry", () => {
  const b = guide("b")
  const plan = planPublish([draft("b", { guide: null, base: b })], [handler], mainWith([guide("a"), b]))
  assert.ok(plan.ok)
  assert.deepEqual(plan.changes, [
    { path: "content/guides/b.json", delete: true },
    { path: "content/guides/index.json", encoding: "utf-8", content: serializeGuideIndex({ order: ["a"] }) },
  ])
})

test("a guide changed on main since the draft started is a conflict, with both versions", () => {
  const a = guide("a")
  const plan = planPublish([draft("a", { guide: { ...a, title: "Mine" }, base: a })], [handler], mainWith([{ ...a, title: "Theirs" }]))
  assert.equal(plan.ok, false)
  assert.ok(!plan.ok && plan.reason === "conflict")
  if (!plan.ok && plan.reason === "conflict") {
    assert.match(plan.conflicts[0].mainText ?? "", /Theirs/)
    assert.match(plan.conflicts[0].draftText, /Mine/)
  }
})

test("a new guide whose address appeared on main meanwhile is a conflict", () => {
  const plan = planPublish([draft("a", { guide: guide("a"), base: null })], [handler], mainWith([guide("a")]))
  assert.ok(!plan.ok && plan.reason === "conflict")
})

test("a guide can't link to one that won't be on the site", () => {
  assert.throws(() => planPublish([draft("c", { guide: guide("c", { related: ["gone"] }), base: null })], [handler], mainWith([guide("a")])), /won't be on the site/)
})

const known = { guides: new Set(["a", "b"]), services: new Set(["csd-registration"]), images: new Set<string>() }
const dates = { published: "2026-10-21", updated: "2026-10-21" }

test("the editor's output passes the guide schema and drops empty rows", () => {
  const result = guideFromForm(
    {
      ...EMPTY_GUIDE_FORM,
      slug: " New-Guide ",
      title: "  A   new guide ",
      description: "What it covers.",
      sections: [{ title: "First", image: null, paragraphs: ["Text.", "  "], steps: ["", "Do this."] }],
      sources: [{ title: "", url: "" }],
      related: ["a", "a"],
      serviceSlug: "csd-registration",
    },
    dates,
    known
  )
  assert.ok(result.ok)
  if (result.ok) {
    assert.equal(result.guide.slug, "new-guide")
    assert.equal(result.guide.title, "A new guide")
    assert.deepEqual(result.guide.sections, [{ title: "First", paragraphs: ["Text."], steps: ["Do this."] }])
    assert.equal(result.guide.sources, undefined)
    assert.deepEqual(result.guide.related, ["a"])
    assert.ok(guideSchema.safeParse(result.guide).success)
  }
})

test("the editor names each problem by its field", () => {
  const result = guideFromForm(
    { ...EMPTY_GUIDE_FORM, slug: "c", title: "", description: "ok", sections: [{ title: "Empty", image: null, paragraphs: [], steps: [] }], sources: [{ title: "Gov", url: "http://x.gov.za" }], related: ["zzz"], serviceSlug: "nope" },
    dates,
    known
  )
  assert.equal(result.ok, false)
  if (!result.ok) {
    assert.ok(result.problems.title)
    assert.ok(result.problems["sections.0"])
    assert.ok(result.problems["sources.0.url"])
    assert.ok(result.problems.related)
    assert.ok(result.problems.serviceSlug)
  }
})

test("every live guide round-trips through the editor unchanged", () => {
  const all = { guides: new Set(GUIDES.map((g) => g.slug)), services: new Set(GUIDES.flatMap((g) => (g.serviceSlug ? [g.serviceSlug] : []))), images: new Set<string>() }
  for (const g of GUIDES) {
    const result = guideFromForm(formFromGuide(g), { published: g.published, updated: g.updated }, all)
    assert.ok(result.ok, g.slug)
    if (result.ok) assert.equal(serializeGuide(result.guide), serializeGuide(g), g.slug)
  }
})

test("a live guide's slug can't change, and a taken slug can't be reused", () => {
  const live = new Set(["a"])
  const drafts = new Set(["d"])
  assert.match(slugProblem({ originalSlug: "a", slug: "a-new", live, drafts }) ?? "", /live/)
  assert.equal(slugProblem({ originalSlug: "a", slug: "a", live, drafts }), null)
  assert.match(slugProblem({ originalSlug: null, slug: "a", live, drafts }) ?? "", /already uses/)
  assert.match(slugProblem({ originalSlug: "x", slug: "d", live, drafts }) ?? "", /already uses/)
  assert.equal(slugProblem({ originalSlug: "d", slug: "d-2", live, drafts }), null)
})
