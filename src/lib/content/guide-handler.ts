import { GUIDE_INDEX_PATH, guideIndexSchema, guideSchema, type Guide, type GuideIndex } from "./guide-schema"
import type { ContentDraft, ContentKindHandler, DraftConflict, FileChange, MainFile } from "./publish-plan"

/**
 * A guide draft. guide is the new version (null takes the guide off the site);
 * base is the version that was live when the draft started (null for a new
 * guide). The draft key is the guide's slug.
 */
export type GuideDraftValue = { guide: Guide | null; base: Guide | null }

export function parseGuideDraftValue(value: unknown): GuideDraftValue | null {
  if (!value || typeof value !== "object") return null
  const { guide, base } = value as Record<string, unknown>
  const parsedGuide = guide === null ? null : guideSchema.safeParse(guide)
  const parsedBase = base === null ? null : guideSchema.safeParse(base)
  if (parsedGuide && !parsedGuide.success) return null
  if (parsedBase && !parsedBase.success) return null
  if (!parsedGuide && !parsedBase) return null
  return { guide: parsedGuide?.data ?? null, base: parsedBase?.data ?? null }
}

export function guideFilePath(slug: string) {
  return `content/guides/${slug}.json`
}

const GUIDE_KEYS = Object.keys(guideSchema.shape) as Array<keyof Guide>

/** One guide as a file: keys in schema order, two-space JSON, newline at the end. */
export function serializeGuide(guide: Guide) {
  const ordered: Record<string, unknown> = {}
  for (const key of GUIDE_KEYS) {
    const value = guide[key]
    if (value === undefined) continue
    ordered[key] =
      key === "sections"
        ? guide.sections.map((section) => ({
            title: section.title,
            ...(section.image ? { image: { src: section.image.src, alt: section.image.alt, width: section.image.width, height: section.image.height } } : {}),
            ...(section.paragraphs ? { paragraphs: section.paragraphs } : {}),
            ...(section.steps ? { steps: section.steps } : {}),
          }))
        : value
  }
  return `${JSON.stringify(ordered, null, 2)}\n`
}

export function serializeGuideIndex(index: GuideIndex) {
  return `${JSON.stringify({ order: index.order }, null, 2)}\n`
}

/** Same content, whatever the key order. */
export function sameGuide(a: Guide | null, b: Guide | null) {
  if (a === null || b === null) return a === b
  return serializeGuide(a) === serializeGuide(b)
}

function parseMainGuide(file: MainFile | undefined): Guide | null {
  if (!file?.text) return null
  const parsed = guideSchema.safeParse(JSON.parse(file.text))
  if (!parsed.success) throw new Error("A guide file on main doesn't match the guide schema")
  return parsed.data
}

/** YYYY-MM-DD in Johannesburg. */
export function johannesburgDate(now: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Johannesburg", year: "numeric", month: "2-digit", day: "2-digit" }).format(now)
}

/**
 * Guides publish as one file each plus index.json. A guide whose file changed
 * on main since its draft started is a conflict. index.json is merged entry by
 * entry, so two new guides never conflict with each other.
 */
export function createGuideHandler(today: () => string): ContentKindHandler {
  return {
    kind: "guide",
    paths: (drafts) => [GUIDE_INDEX_PATH, ...drafts.map((draft) => guideFilePath(draft.key))],
    build(drafts, main) {
      const indexFile = main.get(GUIDE_INDEX_PATH)
      const order = [...guideIndexSchema.parse(indexFile?.text ? JSON.parse(indexFile.text) : { order: [] }).order]
      const changes: FileChange[] = []
      const conflicts: DraftConflict[] = []
      const date = today()

      for (const draft of drafts) {
        const value = parseGuideDraftValue(draft.value)
        if (!value) throw new Error("A guide draft is malformed")
        const path = guideFilePath(draft.key)
        if (value.guide && value.guide.slug !== draft.key) throw new Error("A guide draft's slug doesn't match its key")
        const onMain = parseMainGuide(main.get(path))
        if (!sameGuide(onMain, value.base)) {
          conflicts.push({
            kind: "guide",
            key: draft.key,
            path,
            mainText: main.get(path)?.text ?? null,
            draftText: value.guide ? serializeGuide(value.guide) : "(take this guide off the site)",
          })
          continue
        }
        if (value.guide === null) {
          if (onMain) changes.push({ path, delete: true })
          const at = order.indexOf(draft.key)
          if (at >= 0) order.splice(at, 1)
          continue
        }
        const next: Guide = { ...value.guide, updated: date, published: onMain ? value.guide.published : date }
        changes.push({ path, encoding: "utf-8", content: serializeGuide(guideSchema.parse(next)) })
        if (!order.includes(draft.key)) order.push(draft.key)
      }

      if (conflicts.length > 0) return { changes: [], conflicts }
      for (const draft of drafts) {
        const guide = parseGuideDraftValue(draft.value)?.guide
        for (const related of guide?.related ?? [])
          if (!order.includes(related)) throw new Error(`${draft.key} links to a guide that won't be on the site: ${related}`)
      }
      const index = serializeGuideIndex(guideIndexSchema.parse({ order }))
      if (index !== indexFile?.text) changes.push({ path: GUIDE_INDEX_PATH, encoding: "utf-8", content: index })
      return { changes, conflicts }
    },
    describe(draft: ContentDraft) {
      const value = parseGuideDraftValue(draft.value)
      if (!value) return draft.key
      if (!value.guide) return `take off ${value.base?.title ?? draft.key}`
      return value.base ? value.guide.title : `new guide, ${value.guide.title}`
    },
  }
}

export const guideHandler = createGuideHandler(() => johannesburgDate(new Date()))
