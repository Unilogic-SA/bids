export type { Guide } from "@/lib/content/guide-schema"
import type { Guide } from "@/lib/content/guide-schema"

/** Short labels for the footer; the guide pages carry the full titles. */
export const FOOTER_GUIDES = [
  ["csd-registration", "CSD registration"],
  ["tax-compliance-status-pin", "Tax compliance PIN"],
  ["cidb-registration", "CIDB registration"],
  ["sbd-forms", "SBD forms"],
  ["bbbee-sworn-affidavit", "B-BBEE sworn affidavit"],
  ["tender-response-checklist", "Tender response checklist"],
] as const

export function guidePath(slug: string) {
  return `/guides/${slug}`
}

// About 200 words a minute, rounded up, never below one minute.
export function guideReadingMinutes(guide: Guide) {
  const text = [
    guide.title,
    guide.answer ?? guide.description,
    ...guide.sections.flatMap((section) => [
      section.title,
      ...(section.paragraphs ?? []),
      ...(section.steps ?? []),
    ]),
  ].join(" ")
  return Math.max(1, Math.ceil(text.split(/\s+/).filter(Boolean).length / 200))
}

const guideDateFormat = new Intl.DateTimeFormat("en-ZA", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Africa/Johannesburg",
})

export function formatGuideDate(isoDate: string) {
  return guideDateFormat.format(new Date(`${isoDate}T12:00:00+02:00`))
}
