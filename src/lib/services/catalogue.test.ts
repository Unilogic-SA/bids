import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import test from "node:test"

import { findService, inSentence, RETIRED_SERVICES, serviceName, servicePath, SERVICES, serviceSpacePath } from "./catalogue"

test("there are exactly two services, each fully described", () => {
  assert.deepEqual(SERVICES.map((service) => service.slug), ["tender-drafting", "compliance-house"])
  for (const service of SERVICES) {
    assert.match(service.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    for (const list of [service.included, service.youNeed, service.steps]) assert.ok(list.length >= 3 && list.length <= 5, service.slug)
  }
})

test("requests for services we no longer offer keep their name, and their pages redirect", async () => {
  assert.equal(serviceName("csd-registration"), "CSD registration")
  assert.equal(serviceName("tender-drafting"), "Tender drafting")
  assert.equal(serviceName("made-up"), "Service request")
  const config = await readFile("next.config.ts", "utf8")
  assert.match(config, /RETIRED_SERVICES/)
  for (const slug of Object.keys(RETIRED_SERVICES)) assert.equal(findService(slug), undefined)
})

test("paths and names in a sentence", () => {
  assert.equal(servicePath("tender-drafting"), "/services/tender-drafting")
  assert.equal(serviceSpacePath("abc"), "/workspace/services/abc")
  assert.equal(inSentence("Tender drafting"), "tender drafting")
  assert.equal(inSentence("CSD registration"), "CSD registration")
})
