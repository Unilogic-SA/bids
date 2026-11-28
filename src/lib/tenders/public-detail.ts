import { getTenderDetail } from "./query"

// Public notice data for tender detail pages. No cookies, accounts or workspaces.
//
// There is deliberately no data cache (`unstable_cache`) here: the whole tender
// page is already cached and regenerated every 15 minutes (ISR), so a second
// cache layer only doubled the Workers KV writes per render (1,000/day on the
// Free plan) and added serialisation CPU. See docs/cloudflare-deployment.md.
export async function getPublicTenderDetail(ocid: string) {
  const result = await getTenderDetail(ocid)
  // Throw rather than render an empty page, so a configuration outage is never
  // cached as a tender page. Missing rows render the not-found page.
  if (result.configMissing) throw new Error("Public tender catalog unavailable")
  return result
}
