import { unstable_cache } from "next/cache"
import { getTenderDetail } from "./query"

// Only public notice data enters this cache. No cookies, accounts or workspaces.
// Matches the tender page ISR window (15 minutes). The catalogue is synced every
// 30 minutes, and every regeneration is a Workers KV write (1,000/day on Free).
export const getPublicTenderDetail = unstable_cache(
  async (ocid: string) => {
    const result = await getTenderDetail(ocid)
    if (result.configMissing) throw new Error("Public tender catalog unavailable")
    // Missing rows are retried after the same short TTL; errors are never returned as empty data.
    return result
  },
  ["public-tender-detail-v1"],
  { revalidate: 900, tags: ["public-tender-catalog"] }
)
