import { cache } from "react"
import { createPublicClient, hasSupabasePublicConfig } from "@/lib/supabase/server"
import { summarizeCollection, summarizeMarket, type MarketRow } from "./market"

const MARKET_COLUMNS = "province,buyer_name,industry,closing_at,published_at"
const BATCH_SIZE = 1000
const MAX_BATCHES = 8

type Scope = { province?: string; buyers?: string[] }

// Reads the few columns the Browse tables and fact panels need for every open
// tender in scope. The catalogue holds a few thousand open notices, so this is
// a handful of small requests; pages using it sit behind the edge cache.
async function readOpenRows(scope: Scope = {}) {
  if (!hasSupabasePublicConfig()) throw new Error("Public tender catalog unavailable")
  const supabase = createPublicClient()
  const cutoff = new Date().toISOString()
  const batch = (from: number, withCount: boolean) => {
    let query = supabase
      .from("tenders")
      .select(MARKET_COLUMNS, withCount ? { count: "exact" } : undefined)
      .in("derived_status", ["open", "closing_today"])
      .gt("closing_at", cutoff)
    if (scope.province) query = query.eq("province", scope.province)
    if (scope.buyers?.length) query = query.in("buyer_name", scope.buyers)
    return query.order("ocid", { ascending: true }).range(from, from + BATCH_SIZE - 1)
  }

  const first = await batch(0, true)
  if (first.error) throw new Error(`Market read failed: ${first.error.code}`)
  const rows = (first.data || []) as unknown as MarketRow[]
  const total = first.count ?? rows.length
  const step = rows.length || BATCH_SIZE
  const offsets: number[] = []
  for (let from = step; from < total && offsets.length < MAX_BATCHES - 1; from += step) offsets.push(from)
  const rest = await Promise.all(offsets.map((from) => batch(from, false)))
  for (const result of rest) {
    if (result.error) throw new Error(`Market read failed: ${result.error.code}`)
    rows.push(...((result.data || []) as unknown as MarketRow[]))
  }
  return rows
}

/** Browse-page aggregates, or null when the catalogue cannot be read. */
export const getMarketSummary = cache(async () => {
  try {
    return summarizeMarket(await readOpenRows())
  } catch (error) {
    console.error("market_summary_failed", { message: (error as Error).message })
    return null
  }
})

/** Fact panel for a province or buyer collection, or null on failure. */
export const getCollectionSummary = cache(async (province?: string, buyers?: string[]) => {
  try {
    return summarizeCollection(await readOpenRows({ province, buyers }))
  } catch (error) {
    console.error("collection_summary_failed", { message: (error as Error).message })
    return null
  }
})
