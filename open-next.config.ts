import { defineCloudflareConfig } from "@opennextjs/cloudflare"
import kvIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/kv-incremental-cache"
import { withRegionalCache } from "@opennextjs/cloudflare/overrides/incremental-cache/regional-cache"
import memoryQueue from "@opennextjs/cloudflare/overrides/queue/memory-queue"

// Cached (ISR) pages are stored in Workers KV and fronted by the per-data-centre
// Cache API, so repeat views are served without re-rendering. That keeps public
// pages well inside the Workers Free plan's CPU limit and KV's daily read quota.
export default defineCloudflareConfig({
  incrementalCache: withRegionalCache(kvIncrementalCache, {
    mode: "long-lived",
    shouldLazilyUpdateOnCacheHit: true,
  }),
  queue: memoryQueue,
  enableCacheInterception: true,
})
