import type { ContentKindHandler } from "./publish-plan"

/**
 * Every kind of content admin can publish. Copy (slice 4), guides (slice 7)
 * and images (slice 8) add their handler here.
 */
export const CONTENT_HANDLERS: readonly ContentKindHandler[] = []
