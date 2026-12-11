import media from "../../../content/media.json"

import { mediaSchema, type MediaEntry } from "./media"

/** Images on the site now, from content/media.json as built. */
export const PUBLISHED_IMAGES: MediaEntry[] = mediaSchema.parse(media).images
