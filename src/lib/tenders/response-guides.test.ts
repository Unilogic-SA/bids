import assert from "node:assert/strict"
import test from "node:test"
import { GUIDES } from "../content/guides"
import { isConstructionIndustry, responseGuideLinks } from "./response-guides"

test("CIDB only applies to building and civil work", () => {
  for (const industry of [
    "Construction",
    "Civil engineering",
    "Construction of buildings",
    "Specialised construction activities",
    "Services: Building",
    "Services: Civil",
  ])
    assert.ok(isConstructionIndustry(industry), industry)
  for (const industry of ["Services: Professional", "Supplies: Computer Equipment", null])
    assert.ok(!isConstructionIndustry(industry), String(industry))
})

test("links only to guides that exist", () => {
  const published = new Set(GUIDES.map((guide) => `/guides/${guide.slug}`))
  for (const industry of ["Construction", "Services: General"])
    for (const link of responseGuideLinks(industry)) assert.ok(published.has(link.href))
})

test("every response guide is published", () => {
  assert.deepEqual(
    responseGuideLinks("Construction").map((link) => link.href),
    [
      "/guides/csd-registration",
      "/guides/tax-compliance-status-pin",
      "/guides/sbd-forms",
      "/guides/cidb-registration",
    ]
  )
})
