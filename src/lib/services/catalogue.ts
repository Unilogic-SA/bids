/**
 * What OpenBids offers: one service for now. There is no admin editor: a new
 * service, or a change to one, is a commit to this file and to questions.ts.
 *
 * Kept free of React so server actions, the sitemap and guides can import it.
 * `icon` names a Tabler icon; `src/components/services/service-icon.tsx` maps it.
 */
export type ServiceSlug = "tender-drafting"
/** The shield stands for requests made for a service we no longer offer. */
export type ServiceIcon = "IconFilePencil" | "IconShieldCheck"

export type Service = {
  slug: ServiceSlug
  name: string
  /** One line for cards and lists. */
  summary: string
  /** One paragraph for the service page. */
  description: string
  icon: ServiceIcon
  /** The button that sends the request. */
  action: string
  /** The same, said where the service hasn't been introduced, such as under a guide. */
  invitation: string
  included: string[]
  youNeed: string[]
  steps: string[]
}

export const SERVICES: Service[] = [
  {
    slug: "tender-drafting",
    name: "Tender drafting",
    summary: "We draft your tender response with you, ready to sign and submit.",
    description:
      "Found a tender but short on time, or not sure how to answer it? Tell us which one. We read the documents, draft your response and fill in the forms, and you check everything before you submit it.",
    icon: "IconFilePencil",
    action: "Request a draft",
    invitation: "Get your tender drafted",
    included: [
      "A list of everything the tender asks for",
      "Your response drafted against the tender’s own criteria",
      "The bid forms filled in, ready for you to sign",
      "Changes until you’re happy to submit",
    ],
    youNeed: [
      "The tender you want to bid on",
      "Your company details and registration documents",
      "Examples of similar work you’ve done",
      "Your prices, or the costs to work them out from",
    ],
    steps: [
      "Tell us which tender and what you need help with.",
      "We check the documents and closing date, then send you a quote.",
      "Accept it and we start drafting. You see the work and ask for changes in the chat.",
      "You sign and submit the finished response.",
    ],
  },
]

/**
 * Services we no longer offer. Requests made for them stay visible on both
 * sides, so their names stay here; their old pages redirect (next.config.ts).
 */
export const RETIRED_SERVICES: Record<string, string> = {
  "compliance-house": "Compliance house",
  "csd-registration": "CSD registration",
  "tax-compliance-pin": "Tax compliance PIN",
  "bbbee-affidavit": "B-BBEE affidavit",
  "coid-registration": "COID registration and letter of good standing",
  "cidb-grade-1": "CIDB Grade 1 registration",
  "company-registration": "Company registration",
  "liquor-licence": "Liquor licence registration",
}

/** Registrations people can do themselves, with the guide that explains how. */
const RETIRED_SERVICE_GUIDES: Record<string, string> = {
  "csd-registration": "csd-registration",
  "tax-compliance-pin": "tax-compliance-status-pin",
  "bbbee-affidavit": "bbbee-sworn-affidavit",
  "cidb-grade-1": "cidb-registration",
}

/** Where a retired service's old page leads: its guide if there is one, or what we offer now. */
export function retiredServicePath(slug: string) {
  const guide = RETIRED_SERVICE_GUIDES[slug]
  if (guide) return `/guides/${guide}`
  return slug === "compliance-house" ? servicePath("tender-drafting") : "/services"
}

export function servicePath(slug: string) {
  return `/services/${slug}`
}

/** A customer's own space for one request: status, quotes, files and messages. */
export const MY_SERVICES_PATH = "/workspace/services"
export function serviceSpacePath(requestId: string) {
  return `${MY_SERVICES_PATH}/${requestId}`
}

export function findService(slug: string | null | undefined) {
  return SERVICES.find((service) => service.slug === slug)
}

/** "Tender drafting" → "tender drafting" inside a sentence; CSD and CIDB stay as they are. */
export const inSentence = (name: string) => (/^[A-Z][a-z]/.test(name) ? name[0].toLowerCase() + name.slice(1) : name)

/** The name to show for any request, including ones for services we no longer offer. */
export function serviceName(slug: string) {
  return findService(slug)?.name ?? RETIRED_SERVICES[slug] ?? "Service request"
}
