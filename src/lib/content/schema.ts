import { z } from "zod"

import { siteCopySchema } from "./copy-schema"
import { guideIndexSchema, guideSchema } from "./guide-schema"
import { mediaSchema } from "./media"

/**
 * The schema of every JSON file in content/. A file without an entry here
 * fails the content test, so a new kind of content always comes with its
 * schema. Slice 4 adds site-copy.json, slice 6 the guides, slice 8 media.json.
 */
export const CONTENT_FILE_SCHEMAS: ReadonlyArray<{ pattern: RegExp; schema: z.ZodType }> = [
  { pattern: /^content\/site-copy\.json$/, schema: siteCopySchema },
  { pattern: /^content\/media\.json$/, schema: mediaSchema },
  { pattern: /^content\/guides\/index\.json$/, schema: guideIndexSchema },
  { pattern: /^content\/guides\/[a-z0-9]+(?:-[a-z0-9]+)*\.json$/, schema: guideSchema },
]

export function schemaForContentPath(path: string): z.ZodType | null {
  return CONTENT_FILE_SCHEMAS.find((entry) => entry.pattern.test(path))?.schema ?? null
}
