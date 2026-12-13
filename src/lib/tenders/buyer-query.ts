import { cache } from "react"
import { createPublicClient, hasSupabasePublicConfig } from "@/lib/supabase/server"
import { buildBuyerDirectory, pickMainBuyers, type BuyerActivity, type BuyerEntry } from "./directory"
import type { TenderListingItem } from "./types"

/** Every buyer in the feed, grouped and with the page rule applied. */
export const getBuyerDirectory = cache(async (): Promise<BuyerEntry[]> => {
  if (!hasSupabasePublicConfig()) throw new Error("Public tender catalog unavailable")
  const { data, error } = await createPublicClient().rpc("public_buyer_activity")
  if (error) throw new Error(`Buyer directory unavailable: ${error.code}`)
  return buildBuyerDirectory((data || []) as BuyerActivity[])
})

export async function findBuyer(slug: string) {
  return (await getBuyerDirectory()).find((entry) => entry.slug === slug)
}

// Tender pages only need one buyer's name and link, yet the directory is every
// buyer, read and grouped again for each page. Public and slow to change, so a
// server keeps the last one it read. Only the finished list is kept, never a
// request in progress: Workers can't wait on another visitor's request.
const RECENT_MS = 10 * 60_000
let recent: { at: number; directory: BuyerEntry[] } | null = null

async function getRecentBuyerDirectory() {
  if (recent && Date.now() - recent.at < RECENT_MS) return recent.directory
  const directory = await getBuyerDirectory()
  recent = { at: Date.now(), directory }
  return directory
}

/** The buyer a tender belongs to, or nothing if the directory can't be read. */
export async function buyerForTender(buyerName?: string | null) {
  if (!buyerName) return undefined
  try {
    return (await getRecentBuyerDirectory()).find((entry) => entry.buyers.includes(buyerName))
  } catch (error) {
    console.error("seo_buyer_directory_read_failed", { message: (error as Error).message })
    return undefined
  }
}

/** Links for a province page. The page still renders if the directory can't be read. */
export async function findMainBuyers(feedNames: string[]) {
  try {
    return pickMainBuyers(await getBuyerDirectory(), feedNames)
  } catch (error) {
    console.error("seo_buyer_directory_read_failed", { message: (error as Error).message })
    return [] as BuyerEntry[]
  }
}

export const getBuyerListing = cache(async (slug: string, page = 1) => {
  const buyer = await findBuyer(slug)
  if (!buyer) throw new Error("Unknown buyer")
  const { data, error } = await createPublicClient().rpc("browse_public_tenders", {
    p_topic: null,
    p_province: null,
    p_buyers: buyer.buyers,
    p_page: page,
  })
  if (error) throw new Error(`Buyer listing unavailable: ${error.code}`)
  const result = data as { items: TenderListingItem[]; totalCount: number }
  return { ...result, pageCount: Math.ceil(result.totalCount / 12) }
})

export const getBuyerRecentlyClosed = cache(async (slug: string) => {
  const buyer = await findBuyer(slug)
  if (!buyer) return [] as TenderListingItem[]
  const { data, error } = await createPublicClient().rpc("public_buyer_recently_closed", {
    p_buyers: buyer.buyers,
    p_limit: 5,
  })
  if (error) {
    console.error("seo_buyer_recently_closed_read_failed", { code: error.code })
    return [] as TenderListingItem[]
  }
  return (data || []) as TenderListingItem[]
})
