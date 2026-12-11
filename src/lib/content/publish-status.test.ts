import assert from "node:assert/strict"
import { test } from "node:test"

import { checkStateFrom, decidePublishStep, type PublishFacts } from "./publish-status"

const open: PublishFacts = { pullState: "open", merged: false, mergeableState: "blocked", quality: "missing", deploy: "missing", autoMergeOn: true }

test("each step of a publish, from commit to live", () => {
  assert.deepEqual(decidePublishStep(open), { status: "committed", next: "none", error: null })
  assert.deepEqual(decidePublishStep({ ...open, quality: "running" }), { status: "checking", next: "none", error: null })
  assert.deepEqual(decidePublishStep({ ...open, quality: "success" }), { status: "checking", next: "none", error: null })
  const merged = { ...open, pullState: "closed" as const, merged: true, quality: "success" as const }
  assert.deepEqual(decidePublishStep({ ...merged, deploy: "running" }), { status: "merged", next: "none", error: null })
  assert.deepEqual(decidePublishStep({ ...merged, deploy: "success" }), { status: "live", next: "none", error: null })
})

test("failures stop the publish with a reason", () => {
  assert.equal(decidePublishStep({ ...open, quality: "failure" }).status, "failed")
  assert.equal(decidePublishStep({ ...open, pullState: "closed" }).status, "failed")
  const failedDeploy = decidePublishStep({ ...open, pullState: "closed", merged: true, deploy: "failure" })
  assert.deepEqual(failedDeploy, { status: "failed", next: "none", error: "The production deploy failed." })
})

test("a branch behind main is updated; without auto-merge admin merges once Quality is green", () => {
  assert.equal(decidePublishStep({ ...open, mergeableState: "behind", quality: "success" }).next, "update-branch")
  assert.equal(decidePublishStep({ ...open, quality: "success", autoMergeOn: false }).next, "merge")
  assert.equal(decidePublishStep({ ...open, quality: "running", autoMergeOn: false }).next, "none")
})

test("check runs collapse to one state, newest first", () => {
  assert.equal(checkStateFrom([]), "missing")
  assert.equal(checkStateFrom([{ status: "queued", conclusion: null }]), "queued")
  assert.equal(checkStateFrom([{ status: "in_progress", conclusion: null }]), "running")
  assert.equal(checkStateFrom([{ status: "completed", conclusion: "success" }, { status: "completed", conclusion: "failure" }]), "success")
  assert.equal(checkStateFrom([{ status: "completed", conclusion: "cancelled" }]), "failure")
})
