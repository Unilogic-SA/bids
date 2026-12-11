import { findGuide } from "@/lib/content/guides"
import { guidePath } from "@/lib/tenders/guides"

/**
 * "Usually needed to respond": plain links to the compliance guides a supplier
 * normally needs for a South African public tender. A link only shows once its
 * guide is published, so nothing points at a missing page.
 */
const ALWAYS = [
  { slug: "csd-registration", label: "CSD registration" },
  { slug: "tax-compliance-status-pin", label: "tax compliance PIN" },
  { slug: "sbd-forms", label: "SBD forms" },
]
const CIDB = { slug: "cidb-registration", label: "CIDB grading" }

// Source industries for building and civil work, where CIDB grading applies.
const CONSTRUCTION = /\b(construction|civil|building)\b/i

export function isConstructionIndustry(industry?: string | null) {
  return Boolean(industry && CONSTRUCTION.test(industry))
}

export function responseGuideLinks(industry?: string | null) {
  return [...ALWAYS, ...(isConstructionIndustry(industry) ? [CIDB] : [])]
    .filter((item) => findGuide(item.slug))
    .map((item) => ({ label: item.label, href: guidePath(item.slug) }))
}
