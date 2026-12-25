/** What is done to the thing being bought, when it comes before "of": "supply, delivery and installation of". */
const WORK = "supply|delivery|provision|procurement|purchase|rendering|installation|commissioning|configuration|implementation|maintenance|support|servicing|repair|warranty|offloading|printing|development|enhancement|expansion"
/** The same as verbs, only taken off when joined, so "Supply chain system" keeps its first word. */
const DOING = "supply|deliver|provide|procure|install|configure|migrate|commission|implement|maintain|support|service|repair|activate|offload"
const joined = (words: string) => `(?:${words})(?:(?:,| and|, and| &) (?:${words}))`
const BUYING = "quotations?|proposals?|tenders?|bids?"

const OPENINGS = [
  // "Re-advertisement:", "Request for quotation (RFQ) -"
  new RegExp(`^(?:re-?advert\\w*|(?:request|invitation) for (?:${BUYING})(?: \\(\\w+\\))?)\\s*[:–-]\\s*`, "i"),
  // "Invitation to bid for", "Request for quotation for"
  new RegExp(`^(?:invitation|request) (?:to|for)(?: an?)?(?: open)? (?:${BUYING}) for (?:the )?`, "i"),
  // "Appointment of a suitable service provider for", "Panel of three (03) service providers to"
  /^(?:the )?(?:appointment|panel|invitation|request|tenders are)\b.{0,90}?\bservices? providers?\b(?: to| for)(?: the)? /i,
  // "Appointment of contractors for", where who is appointed is all there is to say
  /^(?:the )?appointment of (?:an? |the )?/i,
  new RegExp(`^submit (?:an? )?(?:${BUYING})(?: to \\S+)? for (?:an? |the )?`, "i"),
  new RegExp(`^(?:the )?(?:${joined(WORK)}*|(?:${WORK})) of (?:an? |the )?`, "i"),
  new RegExp(`^${joined(DOING)}+ (?!of )(?:an? |the )?`, "i")
]

/** How long it runs, which is not what it is for: "a period of three years", "36 months". */
const LENGTH = /^(?:an? |the )?(?:period|term|duration|[\w-]+ (?:\(\w+\) )?(?:months?|years?))\b/i

/**
 * What a tender is for, for a space of a few words. Most official titles open
 * with the same phrase ("Appointment of a service provider for the …"), so cut
 * short they all read alike. Show the official title in full somewhere near.
 */
export function shortTitle(title: string) {
  let short = title.trim()
  for (const opening of OPENINGS) {
    const rest = short.replace(opening, "")
    if (!LENGTH.test(rest)) short = rest
  }
  // Too little left to say what it is.
  if (short.length < 4) return title
  return short.charAt(0).toUpperCase() + short.slice(1)
}
