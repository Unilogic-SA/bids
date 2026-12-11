import { SERVICES } from "@/lib/services/catalogue"
import type { GuideDraftState } from "@/lib/content/guide-drafts"
import { GUIDES } from "@/lib/content/guides"

export const NOINDEX = { index: false, follow: false, googleBot: { index: false, follow: false } } as const

/** Guides a draft can relate to: live ones and drafts that will publish with it. */
export function guideOptions(drafts: ReadonlyMap<string, GuideDraftState>) {
  const options = new Map(GUIDES.map((guide) => [guide.slug, drafts.get(guide.slug)?.value.guide?.title ?? guide.title]))
  for (const [slug, draft] of drafts) if (draft.value.guide && !options.has(slug)) options.set(slug, draft.value.guide.title)
  return [...options].map(([slug, title]) => ({ slug, title }))
}

export const SERVICE_OPTIONS = SERVICES.map((service) => ({ slug: service.slug, title: service.name }))
