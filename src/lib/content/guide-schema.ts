import { z } from "zod"

import { mediaEntrySchema } from "./media"

/** Lowercase words joined by hyphens: the guide's URL is /guides/<slug>. */
export const GUIDE_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
export const GUIDE_FILE = /^content\/guides\/([a-z0-9]+(?:-[a-z0-9]+)*)\.json$/
export const GUIDE_INDEX_PATH = "content/guides/index.json"

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-12-11")

/** Plain text only: guides render text as text, so markup has no place in it. */
function plainText(max: number) {
  return z
    .string()
    .trim()
    .min(1)
    .max(max, `Keep it under ${max} characters`)
    .refine((value) => !/[<>]/.test(value), "Remove < and >; guides are plain text")
}

export const GUIDE_LIMITS = {
  title: 120,
  description: 300,
  answer: 700,
  sectionTitle: 120,
  paragraph: 2000,
  step: 500,
  sections: 30,
  sourceTitle: 200,
} as const

export const guideSectionSchema = z.strictObject({
  title: plainText(GUIDE_LIMITS.sectionTitle),
  /** An image published from admin, shown under the heading. */
  image: mediaEntrySchema.optional(),
  paragraphs: z.array(plainText(GUIDE_LIMITS.paragraph)).max(20).optional(),
  steps: z.array(plainText(GUIDE_LIMITS.step)).max(30).optional(),
})

export const guideSchema = z.strictObject({
  slug: z
    .string()
    .regex(GUIDE_SLUG, "Use lowercase words joined by hyphens")
    .max(80)
    .refine((slug) => slug !== "index", "index is reserved for the list of guides"),
  title: plainText(GUIDE_LIMITS.title),
  description: plainText(GUIDE_LIMITS.description),
  /** ISO date the guide was first published. */
  published: isoDate,
  /** ISO date of the last substantive content change. */
  updated: isoDate,
  /** A two or three sentence answer shown in place of the description on the page. */
  answer: plainText(GUIDE_LIMITS.answer).optional(),
  sections: z.array(guideSectionSchema).min(1).max(GUIDE_LIMITS.sections),
  /** Official sources the guide was checked against, listed at the end. */
  sources: z
    .array(
      z.strictObject({
        title: plainText(GUIDE_LIMITS.sourceTitle),
        url: z.url({ protocol: /^https$/, hostname: z.regexes.domain }).max(500),
      })
    )
    .max(20)
    .optional(),
  /** ISO date the guide was last checked against its sources. */
  checked: isoDate.optional(),
  /** The matching service in the services catalogue. */
  serviceSlug: z.string().regex(GUIDE_SLUG).optional(),
  related: z.array(z.string().regex(GUIDE_SLUG)).max(6),
})

export type Guide = z.infer<typeof guideSchema>
export type GuideSection = z.infer<typeof guideSectionSchema>

/** content/guides/index.json: the order guides are listed in. */
export const guideIndexSchema = z.strictObject({
  order: z.array(z.string().regex(GUIDE_SLUG)).refine((slugs) => new Set(slugs).size === slugs.length, "A guide is listed twice"),
})
export type GuideIndex = z.infer<typeof guideIndexSchema>
