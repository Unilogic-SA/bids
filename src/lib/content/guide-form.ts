import { z } from "zod"

import { guideSchema, type Guide } from "./guide-schema"

/** What the guide editor sends: every field as typed, nothing optional. */
export const guideFormSchema = z.object({
  slug: z.string().max(200),
  title: z.string().max(1000),
  description: z.string().max(2000),
  answer: z.string().max(4000),
  sections: z
    .array(
      z.object({
        title: z.string().max(1000),
        image: z.object({ src: z.string().max(200), alt: z.string().max(1000), width: z.number().int(), height: z.number().int() }).nullable(),
        paragraphs: z.array(z.string().max(10000)).max(40), steps: z.array(z.string().max(4000)).max(60),
      })
    )
    .max(60),
  sources: z.array(z.object({ title: z.string().max(1000), url: z.string().max(2000) })).max(40),
  related: z.array(z.string().max(200)).max(12),
  serviceSlug: z.string().max(200),
  checked: z.string().max(20),
})
export type GuideForm = z.infer<typeof guideFormSchema>

export type GuideFormResult = { ok: true; guide: Guide } | { ok: false; problems: Record<string, string> }

const clean = (text: string) => text.replace(/\r\n/g, "\n").trim()
const line = (text: string) => text.replace(/\s+/g, " ").trim()

/**
 * Turns the editor's fields into a guide: trims text, drops empty paragraphs,
 * steps and sources, and checks the result with the same schema the build
 * uses. Problems are keyed by field path, like "sections.0.title".
 */
export function guideFromForm(
  form: GuideForm,
  dates: { published: string; updated: string },
  known: { guides: ReadonlySet<string>; services: ReadonlySet<string>; images: ReadonlySet<string> }
): GuideFormResult {
  const sections = form.sections.map((section) => {
    const paragraphs = section.paragraphs.map(clean).filter(Boolean)
    const steps = section.steps.map(line).filter(Boolean)
    const image = section.image ? { ...section.image, alt: line(section.image.alt) } : null
    return { title: line(section.title), ...(image ? { image } : {}), ...(paragraphs.length ? { paragraphs } : {}), ...(steps.length ? { steps } : {}) }
  })
  const sources = form.sources.map((source) => ({ title: line(source.title), url: source.url.trim() })).filter((source) => source.title || source.url)
  const slug = line(form.slug).toLowerCase()
  const candidate = {
    slug,
    title: line(form.title),
    description: line(form.description),
    published: dates.published,
    updated: dates.updated,
    ...(clean(form.answer) ? { answer: line(form.answer) } : {}),
    sections,
    ...(sources.length ? { sources } : {}),
    ...(form.checked.trim() ? { checked: form.checked.trim() } : {}),
    ...(form.serviceSlug.trim() ? { serviceSlug: form.serviceSlug.trim() } : {}),
    related: [...new Set(form.related.map((item) => item.trim()).filter(Boolean))],
  }

  const problems: Record<string, string> = {}
  const parsed = guideSchema.safeParse(candidate)
  if (!parsed.success) for (const issue of parsed.error.issues) problems[issue.path.join(".")] ??= plainMessage(issue.message)
  sections.forEach((section, index) => {
    if (!section.paragraphs && !section.steps) problems[`sections.${index}`] ??= "Add a paragraph or a step, or remove this section."
  })
  if (candidate.related.includes(slug)) problems.related = "A guide can't be related to itself."
  else if (candidate.related.some((item) => !known.guides.has(item))) problems.related = "Pick related guides from the list."
  if (candidate.serviceSlug && !known.services.has(candidate.serviceSlug)) problems.serviceSlug = "Pick a service from the list."
  sections.forEach((section, index) => {
    if (section.image && !known.images.has(section.image.src)) problems[`sections.${index}.image`] ??= "Upload the image again."
  })
  if (candidate.checked && Number.isNaN(Date.parse(`${candidate.checked}T12:00:00Z`))) problems.checked = "Use a real date."

  if (Object.keys(problems).length > 0 || !parsed.success) return { ok: false, problems }
  return { ok: true, guide: parsed.data }
}

function plainMessage(message: string) {
  if (/Too small|>=1 characters/i.test(message)) return "This can't be empty."
  if (/Invalid URL|Invalid url/i.test(message)) return "Use a full https:// link."
  return message
}

/** The editor's fields for an existing guide. */
export function formFromGuide(guide: Guide): GuideForm {
  return {
    slug: guide.slug,
    title: guide.title,
    description: guide.description,
    answer: guide.answer ?? "",
    sections: guide.sections.map((section) => ({ title: section.title, image: section.image ?? null, paragraphs: section.paragraphs ?? [], steps: section.steps ?? [] })),
    sources: guide.sources ?? [],
    related: guide.related,
    serviceSlug: guide.serviceSlug ?? "",
    checked: guide.checked ?? "",
  }
}

export const EMPTY_GUIDE_FORM: GuideForm = {
  slug: "",
  title: "",
  description: "",
  answer: "",
  sections: [{ title: "", image: null, paragraphs: [""], steps: [] }],
  sources: [],
  related: [],
  serviceSlug: "",
  checked: "",
}

/**
 * The address rule: a live guide keeps its slug, so links never break, and a
 * draft can't take an address another guide already uses.
 */
export function slugProblem(input: { originalSlug: string | null; slug: string; live: ReadonlySet<string>; drafts: ReadonlySet<string> }): string | null {
  const { originalSlug, slug } = input
  if (originalSlug && input.live.has(originalSlug) && slug !== originalSlug) return "This guide is live, so its address can't change."
  if (slug !== originalSlug && (input.live.has(slug) || input.drafts.has(slug))) return "Another guide already uses this address."
  return null
}
