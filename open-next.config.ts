import { defineCloudflareConfig } from "@opennextjs/cloudflare"
import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache"
import { withRegionalCache } from "@opennextjs/cloudflare/overrides/incremental-cache/regional-cache"
import memoryQueue from "@opennextjs/cloudflare/overrides/queue/memory-queue"

// Cached (ISR) pages are stored in R2 and fronted by the per-data-centre Cache
// API, so repeat views are served without re-rendering. R2 replaced Workers KV
// in December 2026: every first render of a tender page is a cache write, and
// crawlers alone pushed KV towards its 1,000 writes a day. R2's free tier allows
// 1 million writes and 10 million reads a month.
export default defineCloudflareConfig({
  incrementalCache: withRegionalCache(r2IncrementalCache, {
    mode: "long-lived",
    shouldLazilyUpdateOnCacheHit: true,
  }),
  queue: memoryQueue,
  enableCacheInterception: true,
})
