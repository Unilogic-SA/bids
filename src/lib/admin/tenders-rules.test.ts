import assert from "node:assert/strict"
import test from "node:test"

import { containsPattern, parseLookup, parseOcid, refreshMessage, syncProblem, syncRunDuration } from "./tenders-rules"

const at = () => "14:30"

test("lookup text is trimmed, collapsed and capped", () => {
  assert.equal(parseLookup("  road   works "), "road works")
  assert.equal(parseLookup(["a", "b"]), "a")
  assert.equal(parseLookup(undefined), "")
  assert.equal(parseLookup("x".repeat(300)).length, 120)
})

test("LIKE wildcards in lookup text are taken literally", () => {
  assert.equal(containsPattern("50%_off\\"), "%50\\%\\_off\\\\%")
})

test("only OCID-shaped route values are accepted", () => {
  assert.equal(parseOcid("ocds-9t57fa-12345"), "ocds-9t57fa-12345")
  assert.equal(parseOcid(encodeURIComponent("ocds-abc:1.2")), "ocds-abc:1.2")
  assert.equal(parseOcid("a b"), null)
  assert.equal(parseOcid("%E0%A4%A"), null)
  assert.equal(parseOcid("../etc"), null)
})

test("refresh outcomes read as plain sentences", () => {
  assert.match(refreshMessage({ started: true }, at), /Refresh started/)
  assert.equal(refreshMessage({ started: false, reason: "recent_request", retry_after: "x" }, at), "A refresh was requested in the last 10 minutes. Try again after 14:30.")
  assert.match(refreshMessage({ started: false, reason: "run_in_progress" }, at), /A run is going/)
  assert.match(refreshMessage({ started: false, reason: "not_configured" }, at), /secret/)
  assert.match(refreshMessage({ started: false, reason: "error" }, at), /couldn't start/)
})

test("run duration shows seconds or minutes, nothing while running", () => {
  assert.equal(syncRunDuration("2026-12-11T10:00:00Z", null), null)
  assert.equal(syncRunDuration("2026-12-11T10:00:00Z", "2026-12-11T10:00:42Z"), "42s")
  assert.equal(syncRunDuration("2026-12-11T10:00:00Z", "2026-12-11T10:03:05Z"), "3m 5s")
})

test("a failed refresh says why in plain words", () => {
  assert.equal(syncProblem("fetch_sources: Both tender sources unavailable: OCDS The signal has been aborted; portal The signal has been aborted"), "Neither government tender site responded properly.")
  assert.equal(syncProblem("Worker did not record completion within 10 minutes; partial writes may have occurred."), "It stopped before it finished.")
  assert.equal(syncProblem("mark_expired: canceling statement due to statement timeout"), "The database took too long.")
  assert.equal(syncProblem("HTTP 503: "), "The government tender site answered with an error.")
  assert.equal(syncProblem("upsert_catalog: <html><title>502 Bad Gateway</title></html>"), "The database answered with an error.")
  assert.equal(syncProblem("something new"), "something new")
})

test("industry choices are sorted, unique and include the notice's own value", async () => {
  const { industryOptions } = await import("./tenders-rules")
  assert.deepEqual(industryOptions(["Supplies", "Services", "Supplies"], "Odd source value"), ["Odd source value", "Services", "Supplies"])
  assert.deepEqual(industryOptions(["B", "A"], null), ["A", "B"])
})

test("corrections accept a known province or none, and trim the industry", async () => {
  const { correctTenderInput, hideTenderInput } = await import("./tender-corrections")
  assert.deepEqual(correctTenderInput.parse({ ocid: "ocds-1", province: "", industry: "  ", reason: "" }), { ocid: "ocds-1", province: null, industry: null, reason: "" })
  assert.equal(correctTenderInput.parse({ ocid: "ocds-1", province: "Limpopo", industry: "Services: Civil" }).province, "Limpopo")
  assert.equal(correctTenderInput.safeParse({ ocid: "ocds-1", province: "Atlantis", industry: "" }).success, false)
  assert.equal(hideTenderInput.safeParse({ ocid: "bad id", reason: "" }).success, false)
  assert.equal(hideTenderInput.safeParse({ ocid: "ocds-1", reason: "x".repeat(501) }).success, false)
})
