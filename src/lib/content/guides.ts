import { readGuideFiles } from "./guide-files"
import { guideIndexSchema, guideSchema, type Guide } from "./guide-schema"

export type { Guide }

/**
 * Checks the guide files against each other: index.json lists every guide
 * file exactly once, each file's slug is its file name, and related guides
 * exist. Returns the guides in index order, or throws so the build fails
 * rather than shipping a broken guide.
 */
export function parseGuideFiles(files: Record<string, unknown>): Guide[] {
  const { index, ...guideFiles } = files
  const order = guideIndexSchema.parse(index).order
  const names = Object.keys(guideFiles).sort()
  const listed = [...order].sort()
  if (names.join() !== listed.join()) {
    const missing = listed.filter((slug) => !names.includes(slug))
    const unlisted = names.filter((slug) => !listed.includes(slug))
    throw new Error(
      `content/guides/index.json doesn't match the guide files${missing.length ? `; listed without a file: ${missing.join(", ")}` : ""}${unlisted.length ? `; files not listed: ${unlisted.join(", ")}` : ""}`
    )
  }
  const guides = order.map((slug) => {
    const result = guideSchema.safeParse(guideFiles[slug])
    if (!result.success) throw new Error(`content/guides/${slug}.json: ${result.error.issues[0]?.path.join(".")} ${result.error.issues[0]?.message}`)
    if (result.data.slug !== slug) throw new Error(`content/guides/${slug}.json has slug "${result.data.slug}"`)
    return result.data
  })
  for (const guide of guides)
    for (const related of guide.related)
      if (!order.includes(related)) throw new Error(`content/guides/${guide.slug}.json links to a guide that doesn't exist: ${related}`)
  return guides
}

/** Every published guide, in the order of content/guides/index.json. */
export const GUIDES: Guide[] = parseGuideFiles(readGuideFiles())

export function findGuide(slug: string) {
  return GUIDES.find((guide) => guide.slug === slug)
}
