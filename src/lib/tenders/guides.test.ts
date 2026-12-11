import assert from "node:assert/strict"
import test from "node:test"
import { findService } from "../services/catalogue"
import { findGuide, GUIDES } from "../content/guides"
import { FOOTER_GUIDES } from "./guides"

const CHECKED_GUIDES = [
  "csd-registration",
  "tax-compliance-status-pin",
  "cidb-registration",
  "sbd-forms",
  "bbbee-sworn-affidavit",
]

test("guides have unique slugs and related guides that exist", () => {
  assert.equal(new Set(GUIDES.map((guide) => guide.slug)).size, GUIDES.length)
  for (const guide of GUIDES)
    for (const slug of guide.related) assert.ok(findGuide(slug), `${guide.slug} → ${slug}`)
})

test("checked guides open with a short answer and list official sources", () => {
  for (const slug of CHECKED_GUIDES) {
    const guide = findGuide(slug)
    assert.ok(guide, slug)
    const sentences = guide.answer?.split(/(?<=[.!?])\s+/) ?? []
    assert.ok(sentences.length >= 2 && sentences.length <= 3, `${slug}: ${sentences.length}`)
    assert.ok(guide.sources?.length, slug)
    for (const source of guide.sources ?? []) assert.match(source.url, /^https:\/\//)
    assert.match(guide.checked ?? "", /^\d{4}-\d{2}-\d{2}$/)
  }
})

test("a guide's service exists in the services catalogue", () => {
  for (const guide of GUIDES)
    if (guide.serviceSlug) assert.ok(findService(guide.serviceSlug), guide.serviceSlug)
})

test("footer guides all exist", () => {
  for (const [slug] of FOOTER_GUIDES) assert.ok(findGuide(slug), slug)
})
