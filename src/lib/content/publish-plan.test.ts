import assert from "node:assert/strict"
import { test } from "node:test"

import { fileMoved, planPublish, publishBranchName, publishTitleAndBody, type ContentDraft, type ContentKindHandler, type MainFile } from "./publish-plan"

const SHA_A = "a".repeat(40)
const SHA_B = "b".repeat(40)

// A whole-file kind for testing: key "x" writes content/x.json.
const wholeFile: ContentKindHandler = {
  kind: "guide",
  paths: (drafts) => drafts.map((draft) => `content/${draft.key}.json`),
  build(drafts, main) {
    const changes = []
    const conflicts = []
    for (const draft of drafts) {
      const path = `content/${draft.key}.json`
      const text = `${JSON.stringify(draft.value, null, 2)}\n`
      if (fileMoved(draft, main.get(path))) conflicts.push({ kind: draft.kind, key: draft.key, path, mainText: main.get(path)?.text ?? null, draftText: text })
      else changes.push({ path, encoding: "utf-8" as const, content: text })
    }
    return { changes, conflicts }
  },
  describe: (draft) => draft.key,
}

const draft = (key: string, baseSha: string | null, value: unknown = { title: key }): ContentDraft => ({ id: key, kind: "guide", key, value, baseSha, updatedAt: "2026-12-11T20:00:00Z" })

test("drafts become one batch of file changes", () => {
  const main = new Map<string, MainFile>([["content/one.json", { sha: SHA_A, text: "{}" }]])
  const plan = planPublish([draft("one", SHA_A), draft("two", null)], [wholeFile], main)
  assert.equal(plan.ok, true)
  if (!plan.ok) return
  assert.deepEqual(plan.changes.map((change) => change.path), ["content/one.json", "content/two.json"])
  assert.deepEqual(plan.lines, ["Guide: one", "Guide: two"])
})

test("a draft whose file changed on main since it started is refused, with both versions", () => {
  const main = new Map<string, MainFile>([["content/one.json", { sha: SHA_B, text: '{"title":"newer"}' }]])
  const plan = planPublish([draft("one", SHA_A)], [wholeFile], main)
  assert.equal(plan.ok, false)
  if (plan.ok || plan.reason !== "conflict") throw new Error("expected a conflict")
  assert.equal(plan.conflicts[0].mainText, '{"title":"newer"}')
  assert.match(plan.conflicts[0].draftText, /"one"/)
})

test("a new file that someone else created on main meanwhile is also a conflict", () => {
  const main = new Map<string, MainFile>([["content/two.json", { sha: SHA_B, text: "{}" }]])
  const plan = planPublish([draft("two", null)], [wholeFile], main)
  assert.equal(plan.ok, false)
})

test("nothing to publish, unknown kinds and paths outside content are refused", () => {
  assert.deepEqual(planPublish([], [wholeFile], new Map()), { ok: false, reason: "nothing" })
  assert.throws(() => planPublish([{ ...draft("x", null), kind: "copy" }], [wholeFile], new Map()), /No publisher/)
  const escaping: ContentKindHandler = { ...wholeFile, build: () => ({ changes: [{ path: "src/proxy.ts", encoding: "utf-8", content: "" }], conflicts: [] }) }
  assert.throws(() => planPublish([draft("x", null)], [escaping], new Map()), /outside content/)
})

test("commit and PR text lists every item and holds no names or emails", () => {
  const text = publishTitleAndBody(["Copy: Home hero heading", "Guide: How to bid"])
  assert.equal(text.title, "Content: Home hero heading and 1 more")
  assert.match(text.body, /- Copy: Home hero heading\n- Guide: How to bid/)
  assert.doesNotMatch(text.body + text.commitMessage, /@/)
})

test("publish branches are content/<date-time> in Johannesburg time", () => {
  assert.equal(publishBranchName(new Date("2026-12-11T20:15:09Z")), "content/2026-12-11-221509")
})
