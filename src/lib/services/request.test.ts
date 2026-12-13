import assert from "node:assert/strict"
import test from "node:test"

import { describeAnswers, toggleChoice } from "./questions"
import { formatSaPhone, parseServiceRequest } from "./request"

test("a drafting request needs a name, a tender and what to help with", () => {
  const ok = parseServiceRequest({ slug: "tender-drafting", name: "  Thandi  ", tender: "RFQ 12, cleaning", closing: "2027-01-15", help: ["forms", "pricing"], checks: ["tax"] })
  assert.ok(ok.ok)
  assert.equal(ok.data.name, "Thandi")
  assert.equal(ok.data.tenderOcid, null)
  assert.deepEqual(ok.data.details, { tender: "RFQ 12, cleaning", closing: "2027-01-15", help: ["forms", "pricing"] })

  const bad = parseServiceRequest({ slug: "tender-drafting", name: " ", help: [] })
  assert.ok(!bad.ok)
  assert.deepEqual(Object.keys(bad.fields).sort(), ["help", "name", "tender"])
  assert.ok(!parseServiceRequest({ slug: "tender-drafting", name: "T", tender: "x", help: ["all"], closing: "soon" }).ok)
})

test("a chosen tender stands in for the description, and only for drafting", () => {
  const chosen = parseServiceRequest({ slug: "tender-drafting", name: "T", tenderOcid: "ocds-9t57fa-1", tender: "left over", closing: "2027-01-15", help: ["all"] })
  assert.ok(chosen.ok)
  assert.equal(chosen.data.tenderOcid, "ocds-9t57fa-1")
  assert.deepEqual(chosen.data.details, { help: ["all"] })
  assert.ok(!parseServiceRequest({ slug: "tender-drafting", name: "T", tenderOcid: "../x", help: ["all"] }).ok)
  const other = parseServiceRequest({ slug: "compliance-house", name: "T", tenderOcid: "ocds-9t57fa-1", stage: "registered", checks: ["all"] })
  assert.ok(other.ok && other.data.tenderOcid === null)
})

test("a compliance request needs the kind of business and what to check", () => {
  const bad = parseServiceRequest({ slug: "compliance-house", name: "T", checks: ["nonsense"] })
  assert.ok(!bad.ok)
  assert.deepEqual(Object.keys(bad.fields).sort(), ["checks", "stage"])
})

test("retired and unknown services can't be requested, and long notes are refused", () => {
  for (const slug of ["csd-registration", "made-up", ""]) assert.ok(!parseServiceRequest({ slug, name: "T" }).ok, slug)
  const long = parseServiceRequest({ slug: "compliance-house", name: "T", stage: "sole", checks: ["all"], note: "x".repeat(2001) })
  assert.ok(!long.ok && long.fields.note)
})

test("answers read back with the form's own labels", () => {
  assert.deepEqual(describeAnswers("tender-drafting", { tender: "RFQ 12", closing: "2027-01-15", help: ["all"] }), [
    { label: "Tender", values: ["RFQ 12"] },
    { label: "Closing date", values: ["15 January 2027"] },
    { label: "Help needed with", values: ["The whole response"] },
  ])
  assert.deepEqual(describeAnswers("compliance-house", { stage: "sole", checks: ["tax", "cidb"], deadline: 5 }).map((row) => row.label), ["Business", "To check"])
  assert.deepEqual(describeAnswers("csd-registration", { anything: "x" }), [])
})

test("everything and the single choices replace each other", () => {
  assert.deepEqual(toggleChoice(["tax", "csd"], "all", true), ["all"])
  assert.deepEqual(toggleChoice(["all"], "tax", true), ["tax"])
  assert.deepEqual(toggleChoice(["tax", "csd"], "tax", false), ["csd"])
})

test("older requests show their phone number in groups", () => {
  assert.equal(formatSaPhone("0821234567"), "082 123 4567")
  assert.equal(formatSaPhone("+44 20"), "+44 20")
})
