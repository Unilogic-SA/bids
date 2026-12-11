import assert from "node:assert/strict"
import test from "node:test"
import {
  BUYER_IDENTITIES,
  FEATURED_BUYERS,
  buildBuyerDirectory,
  buyerLetter,
  buyerSlug,
  meetsBuyerPageRule,
  tidyBuyerName,
} from "./directory"

test("buyer page rule: five open now or twenty in the last 12 months", () => {
  assert.equal(meetsBuyerPageRule({ openCount: 5, recentCount: 0 }), true)
  assert.equal(meetsBuyerPageRule({ openCount: 0, recentCount: 20 }), true)
  assert.equal(meetsBuyerPageRule({ openCount: 4, recentCount: 19 }), false)
})

test("reviewed identities have unique slugs and feed names, ten names at most", () => {
  const slugs = BUYER_IDENTITIES.map((identity) => identity.slug)
  assert.equal(new Set(slugs).size, slugs.length)
  const names = BUYER_IDENTITIES.flatMap((identity) => identity.buyers)
  assert.equal(new Set(names).size, names.length)
  for (const identity of BUYER_IDENTITIES) {
    assert.match(identity.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    assert.ok(identity.buyers.length >= 1 && identity.buyers.length <= 10)
  }
  assert.deepEqual(
    FEATURED_BUYERS.map((buyer) => buyer.slug),
    ["eskom", "transnet", "city-of-cape-town", "city-of-tshwane", "ethekwini", "sita"]
  )
})

test("groups feed names into one buyer and keeps existing slugs", () => {
  const directory = buildBuyerDirectory([
    { buyer_name: "ESKOM", open_count: 197, recent_count: 1800 },
    { buyer_name: "Airports Company of South Africa", open_count: 3, recent_count: 15 },
    { buyer_name: "Airports Company of South Africa Limited", open_count: 1, recent_count: 6 },
    { buyer_name: "State Information Technology Agency", open_count: 0, recent_count: 60 },
    { buyer_name: "Transnet National Ports Authority", open_count: 9, recent_count: 170 },
    { buyer_name: "Tiny Trust", open_count: 1, recent_count: 2 },
    { buyer_name: "SALDANHA BAY MUNICIPALITY", open_count: 0, recent_count: 25 },
  ])
  const bySlug = new Map(directory.map((entry) => [entry.slug, entry]))
  assert.equal(bySlug.get("eskom")?.name, "Eskom")
  assert.equal(bySlug.get("eskom")?.indexable, true)
  const acsa = bySlug.get("airports-company-south-africa")
  assert.deepEqual(acsa?.buyers, [
    "Airports Company of South Africa",
    "Airports Company of South Africa Limited",
  ])
  assert.equal(acsa?.openCount, 4)
  assert.equal(acsa?.recentCount, 21)
  assert.equal(acsa?.indexable, true)
  // Zero open still keeps an indexable page on the 12-month count.
  assert.equal(bySlug.get("sita")?.indexable, true)
  // A division keeps its own page rather than joining its parent.
  assert.equal(bySlug.get("transnet-national-ports-authority")?.buyers[0], "Transnet National Ports Authority")
  assert.equal(bySlug.get("tiny-trust")?.indexable, false)
  assert.equal(bySlug.get("saldanha-bay-municipality")?.name, "Saldanha Bay Municipality")
  // Sorted by name, ignoring a leading "The".
  const names = directory.map((entry) => entry.name)
  assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b, "en-ZA", { sensitivity: "base" })))
})

test("slugs, tidy names and A to Z letters", () => {
  assert.equal(buyerSlug("Science & Technology"), "science-and-technology")
  assert.equal(buyerSlug("City Power – Johannesburg"), "city-power-johannesburg")
  assert.equal(buyerSlug("Agrément South Africa"), "agrement-south-africa")
  assert.equal(tidyBuyerName("JOBURG THEATRE (SOC) LTD"), "Joburg Theatre (SOC) Ltd")
  assert.equal(tidyBuyerName("IKHALA PUBLIC TVET COLLEGE"), "Ikhala Public TVET College")
  assert.equal(tidyBuyerName("NATIONAL METROLOGY INSTITUTE OF SOUTH AFRICA"), "National Metrology Institute of South Africa")
  assert.equal(tidyBuyerName("ARMSCOR"), "Armscor")
  assert.equal(tidyBuyerName("uMhlathuze Municipality"), "uMhlathuze Municipality")
  assert.equal(buyerLetter("The Presidency"), "P")
  assert.equal(buyerLetter("eThekwini Municipality"), "E")
  assert.equal(buyerLetter("1st Choice"), "#")
})

test("unreviewed names that share a slug stay separate buyers", () => {
  const directory = buildBuyerDirectory([
    { buyer_name: "A and B Water", open_count: 6, recent_count: 0 },
    { buyer_name: "A&B Water", open_count: 6, recent_count: 0 },
    { buyer_name: "a and b  water", open_count: 1, recent_count: 0 },
    { buyer_name: "Eskom!", open_count: 1, recent_count: 0 },
    { buyer_name: "ESKOM", open_count: 1, recent_count: 0 },
  ])
  const bySlug = Object.fromEntries(directory.map((entry) => [entry.slug, entry.buyers]))
  assert.deepEqual(bySlug.eskom, ["ESKOM"])
  assert.deepEqual(bySlug["eskom-2"], ["Eskom!"])
  assert.equal(Object.values(bySlug).filter((names) => names.some((n) => /a.*b.*water/i.test(n))).length, 2)
})
