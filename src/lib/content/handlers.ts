import { copyHandler } from "./copy-handler"
import { guideHandler } from "./guide-handler"
import { imageHandler } from "./image-handler"
import type { ContentKindHandler } from "./publish-plan"

/**
 * Every kind of content admin can publish. Guides (slice 7) and images
 * (slice 8) add their handler here.
 */
export const CONTENT_HANDLERS: readonly ContentKindHandler[] = [copyHandler, guideHandler, imageHandler]
