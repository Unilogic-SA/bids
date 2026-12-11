import assert from "node:assert/strict"
import test from "node:test"

import { SERVICE_GROUPS, SERVICES, findService, servicePath, servicePriceLabel } from "./catalogue"

test("service slugs are unique and URL-safe", () => {
  const slugs = SERVICES.map((service) => service.slug)
  assert.equal(new Set(slugs).size, slugs.length)
  for (const slug of slugs) assert.match(slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/)
})

test("every service belongs to a group and every group has a service", () => {
  const groups = new Set<string>(SERVICE_GROUPS.map((group) => group.id))
  for (const service of SERVICES) assert.ok(groups.has(service.group), service.slug)
  for (const group of groups) assert.ok(SERVICES.some((service) => service.group === group), group)
})

test("each service lists 3 to 5 included items and requirements", () => {
  for (const service of SERVICES) {
    assert.ok(service.included.length >= 3 && service.included.length <= 5, service.slug)
    assert.ok(service.youNeed.length >= 3 && service.youNeed.length <= 5, service.slug)
  }
})

test("the agreed prices are what the cards show", () => {
  const labels = Object.fromEntries(SERVICES.map((service) => [service.slug, servicePriceLabel(service.price)]))
  assert.deepEqual(labels, {
    "csd-registration": "R550",
    "tax-compliance-pin": "R550",
    "bbbee-affidavit": "Free",
    "coid-registration": "R1 750",
    "cidb-grade-1": "R1 650",
    "company-registration": "R950",
    "liquor-licence": "Quote",
  })
})

test("findService and servicePath", () => {
  assert.equal(findService("csd-registration")?.name, "CSD registration")
  assert.equal(findService("nope"), undefined)
  assert.equal(findService(undefined), undefined)
  assert.equal(servicePath("csd-registration"), "/services/csd-registration")
})
