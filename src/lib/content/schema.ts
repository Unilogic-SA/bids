import { z } from "zod"

/**
 * The schema of every JSON file in content/. A file without an entry here
 * fails the content test, so a new kind of content always comes with its
 * schema. Slice 4 adds site-copy.json, slice 6 the guides, slice 8 media.json.
 */
export const CONTENT_FILE_SCHEMAS: ReadonlyArray<{ pattern: RegExp; schema: z.ZodType }> = []

export function schemaForContentPath(path: string): z.ZodType | null {
  return CONTENT_FILE_SCHEMAS.find((entry) => entry.pattern.test(path))?.schema ?? null
}
