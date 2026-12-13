/**
 * The two services OpenBids offers. There is no admin editor: a new service,
 * or a change to one, is a commit to this file and to questions.ts.
 *
 * Kept free of React so server actions, the sitemap and guides can import it.
 * `icon` names a Tabler icon; `src/components/services/service-icon.tsx` maps it.
 */
export type ServiceSlug = "tender-drafting" | "compliance-house"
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
      "Your response drafted against the tender's own criteria",
      "The bid forms filled in, ready for you to sign",
      "Changes until you're happy to submit",
    ],
    youNeed: [
      "The tender you want to bid on",
      "Your company details and registration documents",
      "Examples of similar work you've done",
      "Your prices, or the costs to work them out from",
    ],
    steps: [
      "Tell us which tender and what you need help with.",
      "We check the documents and closing date, then send you a quote.",
      "Accept it and we start drafting. You see the work and ask for changes in the chat.",
      "You sign and submit the finished response.",
    ],
  },
  {
    slug: "compliance-house",
    name: "Compliance house",
    summary: "We check whether your business's compliance is in order, and fix what isn't.",
    description:
      "Tenders are lost on an expired certificate or a missing registration. Send us what you have. We check your business against what government buyers ask for, tell you exactly what's missing, and quote to put it right.",
    icon: "IconShieldCheck",
    action: "Request a check",
    invitation: "Get your compliance checked",
    included: [
      "A review of your registrations, certificates and expiry dates",
      "A clear list of what's in order, what's missing and what expires soon",
      "A quote for anything you want us to sort out",
      "One person who looks after your business from start to finish",
    ],
    youNeed: [
      "Your company registration documents, if you have them",
      "Any certificates you already hold, even expired ones",
      "Your CSD number and tax details, if you have them",
      "A few minutes to tell us about your business",
    ],
    steps: [
      "Tell us about your business and what you'd like checked.",
      "Send your documents in the chat. We tell you what's in order and what's missing.",
      "If there's something to fix, we send you a quote.",
      "Accept it and we do the work, with every update in one place.",
    ],
  },
]

/**
 * Services we no longer offer. Requests made for them stay visible on both
 * sides, so their names stay here; their old pages redirect (next.config.ts).
 */
export const RETIRED_SERVICES: Record<string, string> = {
  "csd-registration": "CSD registration",
  "tax-compliance-pin": "Tax compliance PIN",
  "bbbee-affidavit": "B-BBEE affidavit",
  "coid-registration": "COID registration and letter of good standing",
  "cidb-grade-1": "CIDB Grade 1 registration",
  "company-registration": "Company registration",
  "liquor-licence": "Liquor licence registration",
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
