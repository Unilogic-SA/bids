import assert from "node:assert/strict"
import test from "node:test"
import {
  BUYER_IDENTITIES,
  FEATURED_BUYERS,
  FOOTER_BUYERS,
  INDUSTRY_COLLECTIONS,
  PROVINCE_COLLECTIONS,
  TENDER_COLLECTIONS,
  buildBuyerDirectory,
  buyerLetter,
  buyerSlug,
  meetsBuyerPageRule,
  pickMainBuyers,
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

test("hubs have a heading, a title and a short intro", () => {
  const slugs = new Set<string>()
  for (const collection of TENDER_COLLECTIONS) {
    assert.ok(!slugs.has(`${collection.kind}/${collection.slug}`), collection.slug)
    slugs.add(`${collection.kind}/${collection.slug}`)
    assert.match(collection.heading, /tenders$/, collection.slug)
    assert.ok(collection.title.length <= 60, `${collection.slug} title is too long`)
    const sentences = collection.intro.split(/(?<=\.)\s+/)
    assert.ok(sentences.length <= 2, `${collection.slug} intro is more than two sentences`)
    assert.ok(collection.intro.length <= 260, `${collection.slug} intro is too long`)
  }
  for (const province of PROVINCE_COLLECTIONS) assert.ok(province.mainBuyers?.length, province.slug)
  assert.deepEqual(
    INDUSTRY_COLLECTIONS.map((item) => item.topic),
    ["construction", "security", "cleaning", "information-technology", "marketing"]
  )
})

test("main buyers link only indexable buyer pages, once each", () => {
  const directory = buildBuyerDirectory([
    { buyer_name: "ESKOM", open_count: 40, recent_count: 300 },
    { buyer_name: "Ethekwini Metropolitan Municipality", open_count: 3, recent_count: 120 },
    { buyer_name: "Tiny Local Municipality", open_count: 1, recent_count: 4 },
  ])
  const picked = pickMainBuyers(directory, [
    "Ethekwini Metropolitan Municipality",
    "Tiny Local Municipality",
    "Not In Feed",
    "ESKOM",
    "ESKOM",
  ])
  assert.deepEqual(
    picked.map((buyer) => buyer.slug),
    ["ethekwini", "eskom"]
  )
})

test("footer lists ten buyers, featured first", () => {
  assert.equal(new Set(FOOTER_BUYERS.map((buyer) => buyer.slug)).size, 10)
  assert.deepEqual(FOOTER_BUYERS.slice(0, FEATURED_BUYERS.length), FEATURED_BUYERS)
  for (const buyer of FOOTER_BUYERS.slice(FEATURED_BUYERS.length)) {
    const identity = BUYER_IDENTITIES.find((item) => item.slug === buyer.slug)
    const slug = identity?.slug ?? buyer.slug
    assert.match(slug, /^[a-z0-9-]+$/)
  }
})
