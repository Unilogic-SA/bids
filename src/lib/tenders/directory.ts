/** Deliberately curated registry: no arbitrary topic/location permutations. */
export type TenderCollection = {
  kind: "province" | "industry" | "buyer"
  slug: string
  name: string
  title: string
  description: string
  guidance: string
  province?: string
  topic?: "information-technology" | "marketing"
  buyers?: string[]
  officialUrl?: string
}

const provinceCopy: Record<string, string> = {
  Gauteng:
    "Check the delivery address and briefing venue: a notice listed in Gauteng may cover work at several sites or services for a national buyer.",
  "Western Cape":
    "Read the delivery schedule and site list before pricing travel or delivery. Notices listed in the Western Cape can include multiple locations.",
  "KwaZulu-Natal":
    "Confirm the named delivery site and any compulsory site visit before preparing a response. The province label alone does not establish the place of work.",
  "Eastern Cape":
    "Check whether pricing must cover one site or several delivery points. Use the official documents for addresses, briefing arrangements and submission instructions.",
  "Free State":
    "Check the delivery address, service period and briefing arrangements in the tender pack. The listed province is a source classification rather than a guarantee of local-only work.",
  Limpopo:
    "Review the site list and delivery schedule before estimating transport and attendance costs. Check whether a briefing is compulsory and whether its date has passed.",
  Mpumalanga:
    "Confirm access requirements and exact delivery locations in the documents. Industrial and public-sector sites can have notice-specific briefing or delivery arrangements.",
  "North West":
    "Use the official pack to confirm the work location and submission point. These can differ from the buyer’s office or the province shown in the feed.",
  "Northern Cape":
    "Review distances between the named delivery points before pricing. A province-wide notice may require work at multiple sites rather than one central location.",
  National:
    "National notices are classified separately from the nine provinces. Check the documents for the actual service area: national classification does not necessarily mean delivery in every province.",
}

export const PROVINCE_COLLECTIONS: TenderCollection[] = [
  "Gauteng",
  "Western Cape",
  "KwaZulu-Natal",
  "Eastern Cape",
  "Free State",
  "Limpopo",
  "Mpumalanga",
  "North West",
  "Northern Cape",
  "National",
].map((province) => ({
  kind: "province",
  slug: province.toLowerCase().replaceAll(" ", "-"),
  name: province,
  title:
    province === "National" ? "National government tenders" : `Government tenders in ${province}`,
  description: `Browse current public tenders and RFQs classified as ${province} in the official feed, with buyers, closing dates and available documents.`,
  guidance: provinceCopy[province],
  province,
}))

export const INDUSTRY_COLLECTIONS: TenderCollection[] = [
  {
    kind: "industry",
    slug: "information-technology",
    name: "IT & ICT",
    title: "IT and ICT tenders in South Africa",
    topic: "information-technology",
    description:
      "Find public-sector software, computer equipment, networking, cybersecurity and ICT service opportunities, with closing dates and tender documents.",
    guidance:
      "Read the scope for licence terms, hardware specifications, support periods and required accreditations. This collection matches procurement subjects and selected official classifications; it does not treat every professional-services or media notice as IT.",
  },
  {
    kind: "industry",
    slug: "marketing",
    name: "Marketing & advertising",
    title: "Marketing and advertising tenders in South Africa",
    topic: "marketing",
    description:
      "Browse public-sector marketing, advertising, brand, communications and market-research opportunities with official notice details and documents.",
    guidance:
      "Check whether the scope covers strategy, creative production, media placement or research, and whether these are separate deliverables. Read the tender pack for evaluation criteria, proof of experience and the required pricing format.",
  },
]

export const TENDER_COLLECTIONS = [...INDUSTRY_COLLECTIONS, ...PROVINCE_COLLECTIONS]

/*
 * Buyer pages
 *
 * A buyer gets an indexable page at /tenders/buyer/{slug} when it has at least
 * BUYER_PAGE_RULE.openNow notices open now, or at least
 * BUYER_PAGE_RULE.lastTwelveMonths notices published in the last 12 months
 * (counts from public.public_buyer_activity). Any other buyer in the feed still
 * has a page, but it is noindex and stays out of the sitemap and the A to Z
 * list. A buyer with nothing open keeps its page while the 12-month count holds.
 * See docs/seo.md.
 */
export const BUYER_PAGE_RULE = { openNow: 5, lastTwelveMonths: 20 } as const

export type BuyerIdentity = {
  slug: string
  /** The name people know, used for the H1, title and links. */
  name: string
  /** Exact buyer names in the feed that are this buyer (at most ten). */
  buyers: string[]
  officialUrl?: string
}

/**
 * Reviewed mapping, checked against the live feed in December 2026. Merge two
 * feed names only when they are the same organisation, never a parent and a
 * subsidiary or division (Transnet National Ports Authority and Eskom's
 * transmission company keep their own pages). Every other feed name becomes its
 * own buyer, with a slug made from the name. Slugs here keep existing URLs.
 */
export const BUYER_IDENTITIES: BuyerIdentity[] = [
  { slug: "eskom", name: "Eskom", buyers: ["ESKOM"], officialUrl: "https://www.eskom.co.za/" },
  {
    slug: "transnet",
    name: "Transnet SOC Ltd",
    buyers: ["Transnet SOC Ltd"],
    officialUrl: "https://www.transnet.net/",
  },
  {
    slug: "city-of-cape-town",
    name: "City of Cape Town",
    buyers: ["City of Cape Town"],
    officialUrl: "https://www.capetown.gov.za/",
  },
  {
    slug: "sita",
    name: "SITA",
    buyers: ["State Information Technology Agency"],
    officialUrl: "https://www.sita.co.za/",
  },
  { slug: "city-of-tshwane", name: "City of Tshwane", buyers: ["City of Tshwane"] },
  {
    slug: "ethekwini",
    name: "eThekwini Municipality",
    buyers: ["Ethekwini Metropolitan Municipality"],
  },
  {
    slug: "airports-company-south-africa",
    name: "Airports Company South Africa",
    buyers: ["Airports Company of South Africa", "Airports Company of South Africa Limited"],
  },
  {
    slug: "south-african-bureau-of-standards",
    name: "South African Bureau of Standards (SABS)",
    buyers: ["SA Bureau of Standards", "The South African Bureau of Standards (SABS)"],
  },
  {
    slug: "social-housing-regulatory-authority",
    name: "Social Housing Regulatory Authority",
    buyers: ["Social Housing Regulatory Authority", "The Social Housing Regulatory Authority"],
  },
  // National departments appear under short names; provincial ones carry the
  // province in front ("Limpopo - Health").
  ...(
    [
      ["Health", "Department of Health"],
      ["Basic Education", "Department of Basic Education"],
      ["Defence", "Department of Defence"],
      ["Public Works", "Department of Public Works"],
      ["Transport", "Department of Transport"],
      ["Tourism", "Department of Tourism"],
      ["Home Affairs", "Department of Home Affairs"],
      ["Correctional Services", "Department of Correctional Services"],
      ["Water and Sanitation", "Department of Water and Sanitation"],
      ["Science & Technology", "Department of Science and Technology"],
      ["Justice & Constitutional Development", "Department of Justice and Constitutional Development"],
    ] as const
  ).map(([feed, name]) => ({ slug: buyerSlug(name), name, buyers: [feed] })),
  // Spelling and capitals as the organisations write their own names.
  ...(
    [
      ["Blue crane route local municipality", "Blue Crane Route Local Municipality"],
      ["Dawid kruiper Local Municipality", "Dawid Kruiper Local Municipality"],
      ["Luthuli museum", "Luthuli Museum"],
      ["Majuba Tvet college", "Majuba TVET College"],
      ["Tshwane north tvet college", "Tshwane North TVET College"],
      ["Solplaatje Local Municipality", "Sol Plaatje Local Municipality"],
      ["Ekurhuieni Housing Company", "Ekurhuleni Housing Company"],
      ["Eastern Cape - Officer of the Premier", "Eastern Cape - Office of the Premier"],
      [
        "Kwazulu Natal - Department of Agriculture and Rural Develeopment",
        "Kwazulu Natal - Department of Agriculture and Rural Development",
      ],
    ] as const
  ).map(([feed, name]) => ({ slug: buyerSlug(name), name, buyers: [feed] })),
]

/** The buyers linked from /tenders and the footer, in this order. */
export const FEATURED_BUYER_SLUGS = [
  "eskom",
  "transnet",
  "city-of-cape-town",
  "city-of-tshwane",
  "ethekwini",
  "sita",
] as const

/** Featured buyers as directory links (always reviewed identities). */
export const FEATURED_BUYERS = FEATURED_BUYER_SLUGS.map((slug) => {
  const identity = BUYER_IDENTITIES.find((item) => item.slug === slug)
  if (!identity) throw new Error(`Featured buyer ${slug} has no reviewed identity`)
  return { kind: "buyer" as const, slug, name: identity.name }
})

export function buyerSlug(name: string) {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

const SMALL_WORDS = new Set(["of", "and", "the", "for", "in", "on", "at", "a"])
const ACRONYMS = new Set(["SOC", "TVET", "RSA", "SA", "NPC", "RF", "SETA", "IEC", "CSIR", "ZA"])

/** Feed names in capitals read as shouting; give them ordinary capitals. */
export function tidyBuyerName(raw: string) {
  const name = raw.trim().replace(/\s+/g, " ")
  if (name !== name.toUpperCase() || name.replace(/[^A-Z]/g, "").length < 6) return name
  return name
    .split(" ")
    .map((word, index) => {
      const bare = word.replace(/[^A-Z]/g, "")
      if (ACRONYMS.has(bare)) return word
      const lower = word.toLowerCase()
      if (index > 0 && SMALL_WORDS.has(lower)) return lower
      return lower.replace(/[a-z]/, (letter) => letter.toUpperCase())
    })
    .join(" ")
}

export type BuyerActivity = { buyer_name: string; open_count: number; recent_count: number }

export type BuyerEntry = BuyerIdentity & {
  openCount: number
  recentCount: number
  indexable: boolean
}

export function meetsBuyerPageRule(counts: { openCount: number; recentCount: number }) {
  return (
    counts.openCount >= BUYER_PAGE_RULE.openNow ||
    counts.recentCount >= BUYER_PAGE_RULE.lastTwelveMonths
  )
}

const IDENTITY_BY_FEED_NAME = new Map(
  BUYER_IDENTITIES.flatMap((identity) => identity.buyers.map((buyer) => [buyer, identity] as const))
)

/** Group feed names into buyers, add up their counts and apply the rule. */
export function buildBuyerDirectory(rows: BuyerActivity[]): BuyerEntry[] {
  const entries = new Map<string, BuyerEntry>()
  // Who owns each slug: a reviewed identity, or one unreviewed name (ignoring
  // case and spacing). Unreviewed names never merge with anything else.
  const owners = new Map<string, string>()
  const reviewedFirst = (row: BuyerActivity) => (IDENTITY_BY_FEED_NAME.has(row.buyer_name?.trim()) ? 0 : 1)
  const sorted = [...rows].sort(
    (a, b) =>
      reviewedFirst(a) - reviewedFirst(b) || (a.buyer_name ?? "").localeCompare(b.buyer_name ?? "")
  )
  for (const row of sorted) {
    const feedName = row.buyer_name?.trim()
    if (!feedName) continue
    const identity = IDENTITY_BY_FEED_NAME.get(feedName)
    const owner = identity ? `identity:${identity.slug}` : `name:${feedName.toLowerCase().replace(/\s+/g, " ")}`
    const base = identity?.slug ?? buyerSlug(feedName)
    if (!base) continue
    let slug = base
    for (let n = 2; owners.has(slug) && owners.get(slug) !== owner; n += 1) slug = `${base}-${n}`
    owners.set(slug, owner)
    const entry = entries.get(slug) ?? {
      slug,
      name: identity?.name ?? tidyBuyerName(feedName),
      buyers: [],
      officialUrl: identity?.officialUrl,
      openCount: 0,
      recentCount: 0,
      indexable: false,
    }
    // The listing query takes at most ten names per buyer.
    if (entry.buyers.length < 10 && !entry.buyers.includes(row.buyer_name))
      entry.buyers.push(row.buyer_name)
    entry.openCount += row.open_count || 0
    entry.recentCount += row.recent_count || 0
    entries.set(slug, entry)
  }
  return [...entries.values()]
    .map((entry) => ({ ...entry, indexable: meetsBuyerPageRule(entry) }))
    .sort(compareBuyerNames)
}

function sortKey(name: string) {
  return name.replace(/^the\s+/i, "")
}

export function compareBuyerNames(a: { name: string }, b: { name: string }) {
  return sortKey(a.name).localeCompare(sortKey(b.name), "en-ZA", { sensitivity: "base" })
}

/** The A to Z letter a buyer is listed under ("#" for names starting with a digit). */
export function buyerLetter(name: string) {
  const first = sortKey(name)
    .normalize("NFKD")
    .replace(/[^A-Za-z0-9]/g, "")
    .charAt(0)
    .toUpperCase()
  return /[A-Z]/.test(first) ? first : "#"
}

export function buyerPath(slug: string) {
  return `/tenders/buyer/${slug}`
}

export const BUYERS_INDEX_PATH = "/tenders/buyers"

export function collectionPath(collection: Pick<TenderCollection, "kind" | "slug">) {
  return `/tenders/${collection.kind}/${collection.slug}`
}
export function findCollection(kind: string, slug: string) {
  return TENDER_COLLECTIONS.find((item) => item.kind === kind && item.slug === slug)
}
export function collectionPageHref(collection: TenderCollection, page: number) {
  return `${collectionPath(collection)}${page > 1 ? `?page=${page}` : ""}`
}
