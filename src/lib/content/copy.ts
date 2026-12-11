import siteCopy from "../../../content/site-copy.json"

import { COPY_KEYS, type CopyKey } from "./copy-keys"

const published = siteCopy as Partial<Record<string, string>>

/**
 * The site's text for a key: the published change from content/site-copy.json,
 * or the default in copy-keys.ts. Bundled at build, so it costs no database
 * read and no work on cached pages.
 */
export function copy(key: CopyKey): string {
  const value = published[key]
  return typeof value === "string" && value.length > 0 ? value : COPY_KEYS[key].default
}

/** What is live for every key, for the admin editor. */
export function publishedCopy(): Partial<Record<CopyKey, string>> {
  return { ...published } as Partial<Record<CopyKey, string>>
}
