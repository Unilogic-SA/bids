import assert from "node:assert/strict"
import { test } from "node:test"

import { needsYouRows, syncLogsUrl, weekFacts, type NeedsYouFacts } from "./needs-you"

const calm: NeedsYouFacts = {
  feed: { needsLook: false, title: "Operational", detail: "" },
  failedInvitations: null,
  lastPublish: { status: "live", error: null },
  staleDrafts: 0,
}

test("nothing needs you when all is calm", () => {
  assert.deepEqual(needsYouRows(calm), [])
})

test("each kind of problem gives one row with one action", () => {
  const rows = needsYouRows({
    feed: { needsLook: true, title: "Tender data is stale", detail: "No refresh in 30 hours." },
    failedInvitations: 1,
    lastPublish: { status: "failed", error: "The Quality check failed." },
    staleDrafts: 3,
  })
  assert.deepEqual(rows.map((row) => row.id), ["feed", "invitations", "publish-failed", "drafts"])
  assert.equal(rows[0].action.href, "/admin/tenders")
  assert.equal(rows[1].title, "1 invitation email didn't send")
  assert.equal(rows[2].detail, "The Quality check failed.")
  assert.equal(rows[3].title, "3 saved changes aren't published")
})

test("a publish on its way or live is not a problem; only failed is", () => {
  for (const status of ["committed", "checking", "merged", "live"] as const) {
    assert.deepEqual(needsYouRows({ ...calm, lastPublish: { status, error: null } }), [])
  }
  assert.deepEqual(needsYouRows({ ...calm, lastPublish: null }), [])
})

test("the week's numbers keep their labels, zeros included", () => {
  assert.deepEqual(
    weekFacts({ requests: 2, signUps: 1, workspaces: 3, bidsSaved: 0, quotesSent: 1 }).map((fact) => fact.value),
    [2, 1, 3, 0, 1]
  )
})

test("the sync log link is built only from a real project URL", () => {
  assert.equal(syncLogsUrl("https://abcdefghijklmnopqrst.supabase.co"), "https://supabase.com/dashboard/project/abcdefghijklmnopqrst/functions/sync-tenders/logs")
  assert.equal(syncLogsUrl("https://evil.example.com"), null)
  assert.equal(syncLogsUrl(undefined), null)
})
