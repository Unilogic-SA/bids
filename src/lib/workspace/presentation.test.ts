import { test } from "node:test"
import assert from "node:assert/strict"
import {
  attentionSignals,
  briefingAttended,
  closingUrgency,
  compactWorkspaceDate,
  workspaceDate,
  workspaceMutationMessage,
  workspaceUndoPatch
} from "./presentation"
import {
  clearWorkspaceFilters,
  workspacePagination
} from "./client-state"
import type { WorkspaceEntry } from "./types"
const now = Date.parse("2026-10-14T21:30:00Z") // 23:30 SAST
function bid(closing: string | null): WorkspaceEntry {
  return {
    stage: "preparing",
    outcome: null,
    archived_at: null,
    source_available: true,
    acknowledged_closing_at: closing,
    checklist: [],
    tender: {
      closing_at: closing,
      compulsory_briefing: false,
      briefing_datetime: null
    }
  } as unknown as WorkspaceEntry
}
test("deadline urgency follows SAST calendar boundaries, validity and submission state", () => {
  assert.equal(closingUrgency(bid("2026-10-14T21:45:00Z"), now), "Today")
  assert.equal(closingUrgency(bid("2026-10-14T22:15:00Z"), now), "Tomorrow")
  assert.equal(closingUrgency(bid("2026-10-15T22:00:00Z"), now), "2 days left")
  assert.equal(
    closingUrgency(bid("2026-10-14T20:00:00Z"), now),
    "Deadline passed"
  )
  for (const value of [null, "invalid"]) {
    assert.equal(closingUrgency(bid(value), now), null)
    assert.equal(compactWorkspaceDate(value), "Not supplied")
    assert.equal(workspaceDate(value), "Not supplied")
    assert.deepEqual(attentionSignals(bid(value), now), [])
  }
  assert.equal(
    closingUrgency({ ...bid("2026-10-14T20:00:00Z"), stage: "submitted" }, now),
    null
  )
  assert.equal(
    closingUrgency(
      { ...bid("2026-10-14T20:00:00Z"), archived_at: "2026-10-14" },
      now
    ),
    null
  )
  assert.equal(
    closingUrgency({ ...bid("2026-10-14T20:00:00Z"), outcome: "won" }, now),
    null
  )
})
test("urgent closing remains first when source and briefing alerts coexist", () => {
  const entry = bid("2026-10-14T21:45:00Z")
  entry.source_available = false
  entry.tender.compulsory_briefing = true
  entry.tender.briefing_datetime = "2026-10-14T20:00:00Z"
  assert.deepEqual(
    attentionSignals(entry, now).map((signal) => signal.kind),
    ["close", "briefing", "source"]
  )
  entry.stage = "submitted"
  assert.equal(
    attentionSignals(entry, now).some((signal) => signal.kind === "close"),
    false
  )
})
test("only a missed deadline offers the record-or-archive actions", () => {
  const passed = (closing: string) =>
    attentionSignals(bid(closing), now).filter((signal) => signal.passed)
  assert.equal(passed("2026-10-01T10:00:00Z").length, 1)
  assert.equal(passed("2026-10-14T21:45:00Z").length, 0)
  const submitted = bid("2026-10-01T10:00:00Z")
  submitted.stage = "submitted"
  assert.equal(
    attentionSignals(submitted, now).some((signal) => signal.passed),
    false
  )
  const archived = bid("2026-10-01T10:00:00Z")
  archived.archived_at = "2026-10-02T10:00:00Z"
  assert.equal(
    attentionSignals(archived, now).some((signal) => signal.passed),
    false
  )
})
test("missing and changed closing timestamps generate meaningful change alerts", () => {
  const entry = bid(null)
  entry.acknowledged_closing_at = "invalid"
  assert.deepEqual(attentionSignals(entry, now), [])
  entry.tender.closing_at = "2026-10-20T10:00:00Z"
  assert.deepEqual(
    attentionSignals(entry, now).map((signal) => signal.kind),
    ["deadline"]
  )
})
test("specific feedback confirms briefing, stage, archive and deadline actions", () => {
  assert.equal(
    workspaceMutationMessage({ briefing_attended_at: "2026-10-14T08:00:00Z" }),
    "Briefing marked attended"
  )
  assert.equal(
    workspaceMutationMessage({ briefing_attended_at: null }),
    "Briefing no longer marked attended"
  )
  assert.equal(
    workspaceMutationMessage({ stage: "preparing", status: "preparing" }, "Preparing"),
    "Moved to Preparing"
  )
  assert.equal(
    workspaceMutationMessage({ archive: false }),
    "Restored to workspace"
  )
  assert.equal(
    workspaceMutationMessage({ acknowledge_deadline: true }),
    "Deadline change acknowledged"
  )
})
test("range counts reflect zero results and a partial final page", () => {
  assert.deepEqual(workspacePagination(0, 1, 0), { start: 0, end: 0, pages: 1 })
  assert.deepEqual(workspacePagination(126, 3, 26), {
    start: 101,
    end: 126,
    pages: 3
  })
  assert.deepEqual(workspacePagination(126, 4, 0), {
    start: 0,
    end: 0,
    pages: 3
  })
})
test("filter clearing preserves record state and open bid, and drops old board links", () => {
  const query = new URLSearchParams(
    clearWorkspaceFilters(
      "q=wifi&stage=ready&week=1&page=2&offset_ready=30&state=archived&view=board&bid=abc"
    )
  )
  assert.deepEqual(
    [...query],
    [
      ["state", "archived"],
      ["bid", "abc"]
    ]
  )
})
test("undo is offered only for one-step stage moves and archiving", () => {
  const preparing = { stage: "preparing", archived_at: null } as const
  assert.deepEqual(workspaceUndoPatch(preparing, { stage: "reviewing" }), { stage: "preparing", status: "preparing" })
  assert.deepEqual(workspaceUndoPatch({ ...preparing, status: "s-pricing" }, { stage: "preparing", status: "preparing" }), { stage: "preparing", status: "s-pricing" })
  assert.equal(workspaceUndoPatch({ ...preparing, status: "s-pricing" }, { stage: "preparing", status: "s-pricing" }), null)
  assert.deepEqual(workspaceUndoPatch({ stage: "submitted", archived_at: null }, { stage: "submitted", status: "s-award" }), { stage: "submitted", status: "submitted" })
  assert.deepEqual(workspaceUndoPatch(preparing, { archive: true }), { archive: false })
  assert.deepEqual(
    workspaceUndoPatch({ stage: "preparing", archived_at: "2026-10-01T00:00:00Z" }, { archive: false }),
    { archive: true }
  )
  assert.equal(workspaceUndoPatch(preparing, { stage: "preparing" }), null)
  assert.equal(workspaceUndoPatch(preparing, { stage: "submitted" }), null)
  assert.equal(workspaceUndoPatch({ stage: "submitted", archived_at: null }, { stage: "preparing" }), null)
  assert.equal(workspaceUndoPatch(preparing, { outcome: "won" }), null)
})

test("briefing attendance is read from its own field only", () => {
  const briefingBid = () => {
    const entry = bid("2026-10-20T08:00:00Z")
    entry.tender.compulsory_briefing = true
    entry.tender.briefing_datetime = "2026-10-15T08:00:00Z" // tomorrow, SAST
    entry.briefing_attended_at = null
    return entry
  }
  const kinds = (entry: WorkspaceEntry) =>
    attentionSignals(entry, now).map((signal) => signal.kind)
  const open = briefingBid()
  assert.deepEqual(kinds(open), ["briefing"])
  assert.match(attentionSignals(open, now)[0].text, /not marked attended/)
  assert.equal(briefingAttended(open), false)
  // Marking attended clears the warning; clearing the field brings it back.
  const marked = { ...briefingBid(), briefing_attended_at: "2026-10-14T08:00:00Z" }
  assert.deepEqual(kinds(marked), [])
  assert.equal(briefingAttended(marked), true)
  assert.deepEqual(kinds({ ...marked, briefing_attended_at: null }), ["briefing"])
  // An old ticked item no longer counts: the migration copied it into the
  // field, so clearing the field (Undo) must bring the warning back.
  const legacy = {
    ...briefingBid(),
    checklist: [
      {
        id: "00000000-0000-4000-8000-000000000001",
        label: "Attend compulsory briefing",
        completed: true,
        kind: "compulsory_briefing" as const
      }
    ]
  }
  assert.equal(briefingAttended(legacy), false)
  assert.deepEqual(kinds(legacy), ["briefing"])
  assert.equal(briefingAttended({ ...legacy, briefing_attended_at: "2026-10-14T08:00:00Z" }), true)
  // An ordinary to-do with the same words is not attendance.
  assert.deepEqual(
    kinds({
      ...briefingBid(),
      checklist: [
        { id: "00000000-0000-4000-8000-000000000002", label: "Attend compulsory briefing", completed: true }
      ]
    }),
    ["briefing"]
  )
})
test("briefing attendance gets an Undo that restores the previous value", () => {
  const base = { stage: "preparing" as const, archived_at: null }
  assert.deepEqual(
    workspaceUndoPatch({ ...base, briefing_attended_at: null }, { briefing_attended_at: "2026-10-14T08:00:00Z" }),
    { briefing_attended_at: null }
  )
  assert.deepEqual(
    workspaceUndoPatch({ ...base, briefing_attended_at: "2026-10-14T08:00:00Z" }, { briefing_attended_at: null }),
    { briefing_attended_at: "2026-10-14T08:00:00Z" }
  )
  assert.equal(
    workspaceUndoPatch({ ...base, briefing_attended_at: null }, { briefing_attended_at: null }),
    null
  )
})
