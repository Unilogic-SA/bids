/** Deliberately curated registry: no arbitrary topic/location permutations. */
export type SeoTopic = "information-technology" | "marketing" | "construction" | "security" | "cleaning"

export type TenderCollection = {
  kind: "province" | "industry" | "buyer"
  slug: string
  /** Short name for links and breadcrumbs. */
  name: string
  /** The H1, in the words people search with. */
  heading: string
  /** The page title. */
  title: string
  /** One or two hand-written sentences, shown under the H1 and used as the meta description. */
  intro: string
  province?: string
  topic?: SeoTopic
  /** Feed buyer names linked from a province page, in order. Only indexable buyers show. */
  mainBuyers?: string[]
}

type ProvinceCopy = { heading?: string; title?: string; intro: string; mainBuyers: string[] }

/*
 * Main buyers are the province's busiest buyers in the twelve months to
 * December 2026, chosen by hand to favour buyers based in the province.
 */
const provinceCopy: Record<string, ProvinceCopy> = {
  Gauteng: {
    intro:
      "Tenders and RFQs listed for Gauteng, from the City of Tshwane and Johannesburg Water to national departments with head offices in Pretoria. Check the site address in the documents, as some notices cover more than one place.",
    mainBuyers: [
      "City of Tshwane",
      "Johannesburg Water",
      "ESKOM",
      "Passenger Rail Agency of South Africa",
      "Road Accident Fund",
    ],
  },
  "Western Cape": {
    intro:
      "Tenders and RFQs listed for the Western Cape, from the City of Cape Town, the province’s district and local municipalities, and national bodies with offices in Cape Town.",
    mainBuyers: [
      "City of Cape Town",
      "Cape Winelands District Municipality",
      "Oudtshoorn Municipality",
      "National Research Foundation",
      "Iziko Museums of Cape Town",
    ],
  },
  "KwaZulu-Natal": {
    title: "KZN tenders: KwaZulu-Natal government tenders and RFQs",
    intro:
      "Tenders and RFQs listed for KwaZulu-Natal, from eThekwini, Transnet, the provincial departments and the province’s local municipalities.",
    mainBuyers: [
      "Ethekwini Metropolitan Municipality",
      "Transnet SOC Ltd",
      "Kwazulu Natal - Public Works (Head Office)",
      "Msunduzi Local Municipality",
      "Umzimkhulu Local Municipality",
    ],
  },
  "Eastern Cape": {
    intro:
      "Tenders and RFQs listed for the Eastern Cape. Many come from the provincial departments of health and of roads and public works, and the rest from local municipalities and national bodies.",
    mainBuyers: [
      "Eastern Cape - Health",
      "Eastern Cape - Roads and Public Works",
      "Ingquza Hill Local Municipality",
      "Mnquma Local Municipality",
      "Kouga Municipality",
    ],
  },
  "Free State": {
    intro:
      "Tenders and RFQs listed for the Free State, from municipalities, water boards, provincial departments and Eskom sites in the province.",
    mainBuyers: [
      "ESKOM",
      "Maluti-a-Phofung Water",
      "Moqhaka Local Municipality",
      "CENTLEC SOC LTD",
      "Free State - Public Works",
    ],
  },
  Limpopo: {
    intro:
      "Tenders and RFQs listed for Limpopo, from the provincial public works department, district and local municipalities, and Eskom.",
    mainBuyers: [
      "Limpopo - Public Works",
      "Thulamela Local Municipality",
      "Vhembe District Municipality",
      "Polokwane Municipality",
      "ESKOM",
    ],
  },
  Mpumalanga: {
    intro:
      "Tenders and RFQs listed for Mpumalanga. Many come from Eskom’s power stations in the province, and the rest from municipalities and provincial departments.",
    mainBuyers: [
      "ESKOM",
      "Mbombela Local Municipality",
      "South African Forestry Company Limited",
      "Steve Tshwete Local Municipality",
      "Msukaligwa Local Municipality",
    ],
  },
  "North West": {
    intro:
      "Tenders and RFQs listed for North West, from Necsa, Magalies Water and the province’s district and local municipalities.",
    mainBuyers: [
      "South African Nuclear Energy Corporation Limited",
      "Madibeng Local Municipality",
      "Magalies Water",
      "Ngaka Modiri Molema District Municipality",
      "Bojanala District Municipality",
    ],
  },
  "Northern Cape": {
    intro:
      "Tenders and RFQs listed for the Northern Cape, from local municipalities such as Sol Plaatje and Dawid Kruiper, Alexkor and Eskom.",
    mainBuyers: [
      "Solplaatje Local Municipality",
      "Dawid kruiper Local Municipality",
      "Alexkor Limited",
      "Siyathemba Local Municipality",
      "ESKOM",
    ],
  },
  National: {
    heading: "National government tenders",
    title: "National government tenders and RFQs",
    intro:
      "Tenders and RFQs that the feed lists as national rather than in one province, mostly from national departments and state-owned companies. Check the documents for where the work is done.",
    mainBuyers: [
      "ESKOM",
      "Passenger Rail Agency of South Africa",
      "Air Traffic and Navigation Services Company Limited",
      "Transnet SOC Ltd",
      "National Treasury",
    ],
  },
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
].map((province) => {
  const copy = provinceCopy[province]
  return {
    kind: "province",
    slug: province.toLowerCase().replaceAll(" ", "-"),
    name: province,
    heading: copy.heading ?? `${province} tenders`,
    title: copy.title ?? `${province} tenders: open government tenders and RFQs`,
    intro: copy.intro,
    province,
    mainBuyers: copy.mainBuyers,
  }
})

export const INDUSTRY_COLLECTIONS: TenderCollection[] = [
  {
    kind: "industry",
    slug: "construction",
    name: "Construction",
    heading: "Construction tenders",
    title: "Construction tenders: building, civil and roads work",
    topic: "construction",
    intro:
      "Open building, civil, roads and maintenance work from government buyers. Many notices ask for a minimum CIDB grade, so check it before you price.",
  },
  {
    kind: "industry",
    slug: "security",
    name: "Security",
    heading: "Security tenders",
    title: "Security tenders: guarding, CCTV and alarms",
    topic: "security",
    intro:
      "Open tenders for guarding, armed response, CCTV and access control at government sites. Security service providers must be registered with PSIRA, and tenders for guarding usually ask for proof of registration.",
  },
  {
    kind: "industry",
    slug: "cleaning",
    name: "Cleaning",
    heading: "Cleaning tenders",
    title: "Cleaning tenders: cleaning, hygiene and pest control",
    topic: "cleaning",
    intro:
      "Open tenders for office and building cleaning, hygiene services and pest control at government sites. Check whether the notice has a compulsory briefing or site visit before you price.",
  },
  {
    kind: "industry",
    slug: "information-technology",
    name: "IT & ICT",
    heading: "IT and ICT tenders",
    title: "IT and ICT tenders in South Africa",
    topic: "information-technology",
    intro:
      "Open tenders for software, computer equipment, networks and IT support from government buyers, including SITA.",
  },
  {
    kind: "industry",
    slug: "marketing",
    name: "Marketing & advertising",
    heading: "Marketing and advertising tenders",
    title: "Marketing and advertising tenders in South Africa",
    topic: "marketing",
    intro:
      "Open tenders for advertising, media buying, branding, communications and market research from government buyers.",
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

/**
 * The ten buyers in the public footer: the six featured buyers and the next
 * four by notices in the last 12 months (December 2026). All have indexable pages.
 */
export const FOOTER_BUYERS = [
  ...FEATURED_BUYERS,
  { kind: "buyer" as const, slug: "johannesburg-water", name: "Johannesburg Water" },
  { kind: "buyer" as const, slug: "passenger-rail-agency-of-south-africa", name: "PRASA" },
  { kind: "buyer" as const, slug: "department-of-public-works", name: "Department of Public Works" },
  { kind: "buyer" as const, slug: "airports-company-south-africa", name: "Airports Company South Africa" },
]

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

// One of each, reused: `localeCompare` looks its rules up again for every pair,
// which for the 700 or so buyers cost more than the rest of a tender page's data.
const feedNameOrder = new Intl.Collator()
const buyerNameOrder = new Intl.Collator("en-ZA", { sensitivity: "base" })

/** Group feed names into buyers, add up their counts and apply the rule. */
export function buildBuyerDirectory(rows: BuyerActivity[]): BuyerEntry[] {
  const entries = new Map<string, BuyerEntry>()
  // Who owns each slug: a reviewed identity, or one unreviewed name (ignoring
  // case and spacing). Unreviewed names never merge with anything else.
  const owners = new Map<string, string>()
  const reviewedFirst = (row: BuyerActivity) => (IDENTITY_BY_FEED_NAME.has(row.buyer_name?.trim()) ? 0 : 1)
  const sorted = [...rows].sort(
    (a, b) =>
      reviewedFirst(a) - reviewedFirst(b) || feedNameOrder.compare(a.buyer_name ?? "", b.buyer_name ?? "")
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
  return buyerNameOrder.compare(sortKey(a.name), sortKey(b.name))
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

/**
 * The indexable buyers behind a list of feed names, in the list's order and
 * without repeats. A buyer that falls below the page rule drops out.
 */
export function pickMainBuyers(directory: BuyerEntry[], feedNames: string[]) {
  const picked: BuyerEntry[] = []
  for (const name of feedNames) {
    const entry = directory.find((item) => item.buyers.includes(name))
    if (entry?.indexable && !picked.includes(entry)) picked.push(entry)
  }
  return picked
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
