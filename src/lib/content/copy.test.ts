import assert from "node:assert/strict"
import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import { test } from "node:test"

import { copy } from "./copy"
import { copyHandler, serializeSiteCopy } from "./copy-handler"
import { COPY_KEYS, copyTextProblem, isCopyKey, normalizeCopyText } from "./copy-keys"
import { siteCopySchema } from "./copy-schema"
import { planPublish, type ContentDraft, type MainFile } from "./publish-plan"

const PATH = "content/site-copy.json"
const SHA = "a".repeat(40)

const draft = (key: string, text: string | null, baseText: string | null): ContentDraft => ({
  id: key,
  kind: "copy",
  key,
  value: { text, baseText },
  baseSha: null,
  updatedAt: "2026-12-11T20:00:00Z",
})
const mainWith = (values: Record<string, string>) => new Map<string, MainFile>([[PATH, { sha: SHA, text: serializeSiteCopy(values) }]])

test("with nothing changed, every key renders its default, as on production today", async () => {
  const published = JSON.parse(await readFile(PATH, "utf8"))
  for (const key of Object.keys(COPY_KEYS) as Array<keyof typeof COPY_KEYS>) {
    assert.equal(copy(key), published[key] ?? COPY_KEYS[key].default)
  }
})

test("every key in site-copy.json is defined and within its limit", async () => {
  assert.equal(siteCopySchema.safeParse(JSON.parse(await readFile(PATH, "utf8"))).success, true)
  assert.equal(siteCopySchema.safeParse({ "home.hero.heading": "x".repeat(81) }).success, false)
  assert.equal(siteCopySchema.safeParse({ "home.unknown": "x" }).success, false)
  assert.equal(siteCopySchema.safeParse({ "footer.tagline": "<b>hi</b>" }).success, false)
})

test("every copy() call in the code names a defined key", async () => {
  const walk = async (dir: string): Promise<string[]> =>
    (await Promise.all((await readdir(dir, { withFileTypes: true })).map((entry) => (entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)])))).flat()
  const used = new Set<string>()
  for (const file of (await walk("src")).filter((path) => /\.tsx?$/.test(path) && !path.includes(".test."))) {
    for (const match of (await readFile(file, "utf8")).matchAll(/\bcopy\("([^"]+)"\)/g)) used.add(match[1])
  }
  assert.ok(used.size >= 10)
  for (const key of used) assert.ok(isCopyKey(key), `copy("${key}") is not in copy-keys.ts`)
})

test("text over its limit, empty, or with tags can't be saved", () => {
  assert.equal(copyTextProblem("home.hero.heading", "x".repeat(80)), null)
  assert.match(copyTextProblem("home.hero.heading", "x".repeat(81)) ?? "", /80 characters/)
  assert.ok(copyTextProblem("home.hero.heading", ""))
  assert.ok(copyTextProblem("footer.tagline", "<script>"))
  assert.equal(normalizeCopyText("  Two\n lines  "), "Two lines")
})

test("copy drafts merge into site-copy.json, and a reset removes the key", () => {
  const main = mainWith({ "footer.tagline": "Old tagline", "home.hero.heading": "Tenders" })
  const plan = planPublish(
    [draft("home.hero.intro", "A new intro.", null), draft("footer.tagline", null, "Old tagline")],
    [copyHandler],
    main
  )
  assert.equal(plan.ok, true)
  if (!plan.ok) return
  assert.equal(plan.changes.length, 1)
  const change = plan.changes[0]
  assert.ok("content" in change)
  assert.deepEqual(JSON.parse(change.content), { "home.hero.heading": "Tenders", "home.hero.intro": "A new intro." })
  // Keys keep the order of copy-keys.ts, so diffs stay small.
  assert.ok(change.content.indexOf("home.hero.heading") < change.content.indexOf("home.hero.intro"))
  assert.deepEqual(plan.lines, ["Copy: Home intro", "Copy: Footer tagline"])
})

test("a key changed on main since the draft started is a conflict; other keys are not", () => {
  const main = mainWith({ "home.hero.heading": "Changed by someone else" })
  const conflict = planPublish([draft("home.hero.heading", "Mine", null)], [copyHandler], main)
  assert.equal(conflict.ok, false)
  if (conflict.ok || conflict.reason !== "conflict") throw new Error("expected a conflict")
  assert.deepEqual(conflict.conflicts[0], { kind: "copy", key: "home.hero.heading", path: PATH, mainText: "Changed by someone else", draftText: "Mine" })

  const fine = planPublish([draft("footer.tagline", "Mine", null)], [copyHandler], main)
  assert.equal(fine.ok, true)
})

test("a publish that changes nothing is nothing", () => {
  const main = mainWith({ "footer.tagline": "Same" })
  assert.deepEqual(planPublish([draft("footer.tagline", "Same", "Same")], [copyHandler], main), { ok: false, reason: "nothing" })
})
