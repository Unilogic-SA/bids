/**
 * Every piece of public site copy that admin can edit, with today's text as
 * its default. content/site-copy.json holds only the keys that were changed.
 * Plain text only: no HTML or Markdown, so there is nothing to sanitise.
 * Adding a key: add it here, then call copy with that key where the text is.
 */

export type CopyKeyDefinition = {
  /** Which admin group it is edited in. */
  page: "Home" | "About" | "Services" | "Guides" | "Footer"
  label: string
  default: string
  max: number
  multiline: boolean
}

export const COPY_KEYS = {
  "home.hero.heading": {
    page: "Home",
    label: "Heading",
    default: "South African public tenders",
    max: 80,
    multiline: false,
  },
  "home.hero.intro": {
    page: "Home",
    label: "Intro",
    default: "Open tenders from the National Treasury eTenders portal. Search, check the documents and track your bid through to submission.",
    max: 240,
    multiline: true,
  },
  "about.title": {
    page: "About",
    label: "Title (also the browser tab and search result title)",
    default: "About OpenBids and our sources",
    max: 80,
    multiline: false,
  },
  "about.description": {
    page: "About",
    label: "Summary (also the search result description)",
    default: "How OpenBids collects and organizes South African public tender notices, and what to check before preparing a bid.",
    max: 200,
    multiline: true,
  },
  "about.independent.heading": {
    page: "About",
    label: "First section heading",
    default: "An independent tool for suppliers",
    max: 80,
    multiline: false,
  },
  "about.independent.body": {
    page: "About",
    label: "First section text",
    default:
      "OpenBids is operated by Unilogic (Pty) Ltd. It helps suppliers discover South African public tenders, save opportunities, prepare responses and track their bid progress. OpenBids is independent of National Treasury and the issuing buyers.",
    max: 600,
    multiline: true,
  },
  "about.dates.heading": {
    page: "About",
    label: "Dates section heading",
    default: "Dates, status and freshness",
    max: 80,
    multiline: false,
  },
  "about.dates.body1": {
    page: "About",
    label: "Dates section, first paragraph",
    default:
      "Times are displayed in South African Standard Time. Open collections exclude notices whose recorded closing time has passed. Closed notices may remain available for reference. A passed closing time does not establish that a contract was awarded.",
    max: 600,
    multiline: true,
  },
  "about.dates.body2": {
    page: "About",
    label: "Dates section, second paragraph",
    default:
      "A notice’s last-updated date refers to recorded source information. Source changes, missing fields and synchronization delays can affect what you see. A newly imported record is not necessarily a newly published tender.",
    max: 600,
    multiline: true,
  },
  "about.grouping.heading": {
    page: "About",
    label: "Browse pages section heading",
    default: "How browse pages are grouped",
    max: 80,
    multiline: false,
  },
  "about.grouping.body1": {
    page: "About",
    label: "Browse pages section, first paragraph",
    default:
      "Province collections use the province classification in the source feed. This can differ from a buyer’s head-office location or a specific delivery site. National notices have their own collection.",
    max: 600,
    multiline: true,
  },
  "about.grouping.body2": {
    page: "About",
    label: "Browse pages section, second paragraph",
    default:
      "Industry collections use selected official classifications and procurement-subject matching. These are discovery aids, not eligibility assessments. Buyer collections use reviewed exact buyer names; separately named entities are not automatically combined.",
    max: 600,
    multiline: true,
  },
  "about.documents.heading": {
    page: "About",
    label: "Documents section heading",
    default: "Documents and preparation",
    max: 80,
    multiline: false,
  },
  "about.documents.body1": {
    page: "About",
    label: "Documents section, first paragraph",
    default:
      "Documents remain attributable to their issuing source. Availability can depend on the external host. OpenBids summaries, checklists and guides do not replace the full pack or the buyer’s instructions.",
    max: 600,
    multiline: true,
  },
  "about.documents.body2": {
    page: "About",
    label: "Documents section, second paragraph",
    default:
      "Saving a tender, changing a Workspace stage or recording submission does not deliver a bid. Submit through the buyer’s specified channel and retain proof where available.",
    max: 600,
    multiline: true,
  },
  "services.intro": {
    page: "Services",
    label: "Intro",
    default: "Get help with the parts that take the longest: writing the tender, and getting your compliance in order. Tell us what you need and we'll send you a quote.",
    max: 240,
    multiline: true,
  },
  "guides.intro": {
    page: "Guides",
    label: "Intro (also the search result description)",
    default: "Practical guides to reading public procurement notices, preparing a response and keeping track of deadlines.",
    max: 200,
    multiline: true,
  },
  "footer.tagline": {
    page: "Footer",
    label: "Tagline",
    default: "Independent public tender discovery. Not affiliated with National Treasury or the issuing buyers.",
    max: 160,
    multiline: true,
  },
} as const satisfies Record<string, CopyKeyDefinition>

export type CopyKey = keyof typeof COPY_KEYS

export const COPY_PAGES = ["Home", "About", "Services", "Guides", "Footer"] as const

export function isCopyKey(key: unknown): key is CopyKey {
  return typeof key === "string" && Object.hasOwn(COPY_KEYS, key)
}

/**
 * Whitespace tidied the same way on save and on publish. Pages render copy as
 * one paragraph, so line breaks become spaces.
 */
export function normalizeCopyText(value: string) {
  return value.replace(/\s+/g, " ").trim()
}

/** A reason the text can't be saved, or null when it can. */
export function copyTextProblem(key: CopyKey, text: string): string | null {
  const definition = COPY_KEYS[key]
  if (text.length === 0) return "Write some text, or use Reset to default."
  if (text.length > definition.max) return `Keep it to ${definition.max} characters.`
  if (/[<>]/.test(text)) return "Plain text only: leave out < and >."
  return null
}
