/**
 * The services OpenBids' team handles for customers. There is no admin editor:
 * a new service, or a price change, is a commit to this file.
 *
 * Kept free of React so server actions, the sitemap and guides can import it.
 * `icon` names a Tabler icon; `src/components/services/service-icon.tsx` maps it.
 */

export const SERVICE_GROUPS = [
  {
    id: "tender-compliance",
    name: "Tender compliance",
    description: "The registrations and certificates most tenders ask for.",
  },
  {
    id: "company",
    name: "Company",
    description: "Set up the business you'll be bidding with.",
  },
  {
    id: "licences",
    name: "Licences",
    description: "Licences for regulated trades.",
  },
] as const

export type ServiceGroupId = (typeof SERVICE_GROUPS)[number]["id"]

export type ServiceIcon =
  | "IconFileCertificate"
  | "IconReceiptTax"
  | "IconScale"
  | "IconShieldCheck"
  | "IconBackhoe"
  | "IconBuilding"
  | "IconGlassFull"

/** Rand, excluding any government fees; or free; or priced per request. */
export type ServicePrice = number | "free" | "quote"

export type Service = {
  slug: string
  name: string
  /** One line for the card. */
  summary: string
  /** One paragraph for the service page. */
  description: string
  price: ServicePrice
  turnaround: string
  group: ServiceGroupId
  icon: ServiceIcon
  included: string[]
  youNeed: string[]
  popular?: boolean
}

export const SERVICES: Service[] = [
  {
    slug: "csd-registration",
    name: "CSD registration",
    summary: "Register on National Treasury's supplier database",
    description:
      "Government buyers can only award work to suppliers registered on the Central Supplier Database (CSD). We create or complete your CSD profile, link your tax and bank details, and send you your supplier number once it's active.",
    price: 550,
    turnaround: "10 working days",
    group: "tender-compliance",
    icon: "IconFileCertificate",
    popular: true,
    included: [
      "A check of what you already have before we start",
      "Your CSD profile created or completed",
      "Tax and bank details linked for verification",
      "Your supplier number (MAAA) and registration report",
    ],
    youNeed: [
      "Company registration documents from CIPC",
      "ID copies for every director or member",
      "A bank confirmation letter for the business account",
      "Your SARS tax number and eFiling details",
    ],
  },
  {
    slug: "tax-compliance-pin",
    name: "Tax compliance PIN",
    summary: "Get the SARS TCS PIN tenders ask for",
    description:
      "Most tenders ask for a tax compliance status (TCS) PIN so the buyer can check you're in good standing with SARS. We request the PIN on eFiling, tell you if anything is outstanding, and send you the PIN and status letter.",
    price: 550,
    turnaround: "10 working days",
    group: "tender-compliance",
    icon: "IconReceiptTax",
    included: [
      "A check of your tax compliance status on eFiling",
      "A list of anything outstanding, if there is",
      "Your TCS PIN requested",
      "The PIN and status letter emailed to you",
    ],
    youNeed: [
      "Your SARS tax number",
      "Access to your SARS eFiling profile",
      "Tax returns filed up to date",
    ],
  },
  {
    slug: "bbbee-affidavit",
    name: "B-BBEE affidavit",
    summary: "Sworn affidavit for small businesses under R10m turnover",
    description:
      "Businesses with an annual turnover under R10 million can prove their B-BBEE level with a sworn affidavit instead of a verification certificate. We prepare the right affidavit for your business and tell you how to have it commissioned.",
    price: "free",
    turnaround: "1 day",
    group: "tender-compliance",
    icon: "IconScale",
    included: [
      "The correct affidavit for your sector and turnover",
      "Your details and ownership filled in",
      "Steps to have it signed before a commissioner of oaths",
    ],
    youNeed: [
      "Your company registration details",
      "Your latest annual turnover",
      "Black ownership percentages for the business",
    ],
  },
  {
    slug: "coid-registration",
    name: "COID registration and letter of good standing",
    summary: "Register for COID and get the letter tenders ask for",
    description:
      "Employers must register with the Compensation Fund, and construction and service tenders often ask for a COID letter of good standing. We register your business, submit the return of earnings, and get your letter.",
    price: 1750,
    turnaround: "21 days",
    group: "tender-compliance",
    icon: "IconShieldCheck",
    included: [
      "Registration with the Compensation Fund",
      "Your return of earnings submitted",
      "Your letter of good standing requested",
      "The letter emailed to you once issued",
    ],
    youNeed: [
      "Company registration documents from CIPC",
      "ID copies for every director or member",
      "Number of employees and annual earnings",
      "A bank confirmation letter for the business account",
    ],
  },
  {
    slug: "cidb-grade-1",
    name: "CIDB Grade 1 registration",
    summary: "Construction contractor registration",
    description:
      "Public construction work needs a CIDB contractor grading. Grade 1 is the entry level and the one most new contractors start with. We register your business on the CIDB register of contractors in the classes of work you do.",
    price: 1650,
    turnaround: "10 working days",
    group: "tender-compliance",
    icon: "IconBackhoe",
    included: [
      "Advice on the classes of work to register for",
      "Your CIDB application completed and submitted",
      "Follow-up with CIDB until you're graded",
      "Your registration certificate emailed to you",
    ],
    youNeed: [
      "Company registration documents from CIPC",
      "ID copies for every director or member",
      "Your CSD supplier number",
      "Your tax compliance PIN",
    ],
  },
  {
    slug: "company-registration",
    name: "Company registration",
    summary: "Register a (Pty) Ltd with CIPC",
    description:
      "Register a private company with CIPC so you can open a business account and register as a supplier. We reserve your name, register the company and send you the registration documents.",
    price: 950,
    turnaround: "About a week",
    group: "company",
    icon: "IconBuilding",
    included: [
      "Name reservation, with alternatives if your first choice is taken",
      "Company registration with CIPC",
      "Your registration certificate and memorandum of incorporation",
    ],
    youNeed: [
      "Up to four name choices for the company",
      "ID copies for every director",
      "Contact details and an address for the business",
    ],
  },
  {
    slug: "liquor-licence",
    name: "Liquor licence registration",
    summary: "Apply to your provincial liquor board",
    description:
      "Selling liquor needs a licence from the liquor board in your province. Requirements and fees differ by province and type of licence, so we look at your premises and plans first and send you a quote.",
    price: "quote",
    turnaround: "4 to 6 months",
    group: "licences",
    icon: "IconGlassFull",
    included: [
      "Advice on the right licence for your business",
      "A quote, with the government fees shown separately",
      "Your application prepared and lodged with the liquor board",
    ],
    youNeed: [
      "Company registration documents from CIPC",
      "Proof you can use the premises (lease or title deed)",
      "Zoning approval for the premises",
      "ID copies for every director or member",
    ],
  },
]

export function servicePath(slug: string) {
  return `/services/${slug}`
}

export function findService(slug: string | null | undefined) {
  return SERVICES.find((service) => service.slug === slug)
}

export function servicesInGroup(group: ServiceGroupId) {
  return SERVICES.filter((service) => service.group === group)
}

/** What a card shows: "R550", "R1,750", "Free" or "Quote". */
export function servicePriceLabel(price: ServicePrice) {
  if (price === "free") return "Free"
  if (price === "quote") return "Quote"
  // Comma thousands, as on the cards and in emails, whatever the runtime locale.
  return `R${String(Math.round(price)).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`
}
