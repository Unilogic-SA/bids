import assert from "node:assert/strict"
import test from "node:test"
import { buildTenderAbout, formatNoticeDate } from "./tender-about"

const now = new Date("2026-12-11T10:00:00Z")

test("formats dates like the rest of the app", () => {
  assert.equal(formatNoticeDate("2026-12-19T09:00:00Z"), "19 Dec 2026, 11:00 SAST")
  assert.equal(formatNoticeDate("2026-12-18T22:00:00Z"), "19 Dec 2026")
  assert.equal(formatNoticeDate("not a date"), null)
  assert.equal(formatNoticeDate(null), null)
})

test("builds the summary from real fields only", () => {
  assert.deepEqual(
    buildTenderAbout({
      buyer: "City of Cape Town",
      subject: "Supply and delivery of laptops.",
      province: "Western Cape",
      closingAt: "2026-12-19T09:00:00Z",
      compulsoryBriefing: true,
      briefingAt: "2026-12-15T08:00:00Z",
      documentCount: 3,
      now,
    }),
    [
      "City of Cape Town is asking for bids for supply and delivery of laptops in Western Cape.",
      "Bids close on 19 Dec 2026, 11:00 SAST, and there is a compulsory briefing on 15 Dec 2026, 10:00 SAST.",
      "The notice comes with 3 documents to download.",
    ]
  )
})

test("skips empty clauses and keeps acronyms", () => {
  assert.deepEqual(
    buildTenderAbout({ subject: "SITA laptops", province: "National", documentCount: 1, now }),
    [
      "This notice asks for bids for SITA laptops.",
      "The notice comes with one document to download.",
    ]
  )
  assert.deepEqual(buildTenderAbout({ now }), [])
  assert.deepEqual(
    buildTenderAbout({ buyer: "Eskom", subject: "Cable repairs", compulsoryBriefing: true, now }),
    ["Eskom is asking for bids for cable repairs.", "The briefing is compulsory."]
  )
})

test("speaks in the past tense once a tender has closed", () => {
  assert.deepEqual(
    buildTenderAbout({
      buyer: "Transnet",
      subject: "Fencing",
      closingAt: "2026-12-01T09:00:00Z",
      closed: true,
      compulsoryBriefing: true,
      briefingAt: "2026-11-20T08:00:00Z",
      now,
    }),
    ["Transnet asked for bids for fencing.", "Bids closed on 1 Dec 2026, 11:00 SAST."]
  )
})

test("does not repeat the words the sentence already says", () => {
  assert.deepEqual(
    buildTenderAbout({ buyer: "ESKOM", subject: "For the design and supply of a microgrid", now }),
    ["ESKOM is asking for bids for the design and supply of a microgrid."]
  )
  assert.deepEqual(
    buildTenderAbout({
      buyer: "ESKOM",
      subject: "Request for proposal for the establishment of a panel of suppliers",
      now,
    }),
    ["ESKOM is asking for bids for the establishment of a panel of suppliers."]
  )
  assert.deepEqual(
    buildTenderAbout({ buyer: "Transnet", subject: "Request for Quotation: fencing", now }),
    ["Transnet is asking for bids for fencing."]
  )
  assert.deepEqual(
    buildTenderAbout({ buyer: "Eskom", subject: "Forklift repairs", now }),
    ["Eskom is asking for bids for forklift repairs."]
  )
  // Only whole words: "bidder" is not "bid".
  assert.deepEqual(
    buildTenderAbout({ buyer: "Eskom", subject: "Request for bidder registration", now }),
    ["Eskom is asking for bids for request for bidder registration."]
  )
})
