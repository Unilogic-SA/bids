import { collectSitemapBatches } from "./sitemap-batches"
import { createPublicClient, hasSupabasePublicConfig } from "@/lib/supabase/server"
import { getIndustryRawValues, getTenderTypeRawValues } from "@/lib/tenders/filters"
import { LISTING_PAGE_SIZE } from "@/lib/tenders/navigation"
import type {
  ListingSearchParams,
  ListingSort,
  TenderDetail,
  TenderDocument,
  TenderListingItem,
  TenderSitemapItem,
} from "@/lib/tenders/types"

const LISTING_COLUMNS = [
  "ocid",
  "source_site",
  "detail_path",
  "tender_no",
  "tender_type",
  "department",
  "buyer_name",
  "title",
  "title_snippet",
  "bid_description",
  "province",
  "industry",
  "views_count",
  "published_at",
  "closing_at",
  "status",
  "derived_status",
  "is_new",
  "documents_count",
].join(",")

const DETAIL_COLUMNS = [
  LISTING_COLUMNS,
  "release_id",
  "tender_source_id",
  "source_listing_url",
  "detail_url",
  "listing_type",
  "procurement_category",
  "procurement_method",
  "procurement_method_details",
  "header_timestamp",
  "opening_at",
  "modified_at",
  "imported_at",
  "original_source_url",
  "source_label",
  "place_raw",
  "address_line",
  "suburb_or_area",
  "city",
  "postal_code",
  "delivery_location_confidence",
  "contact_person",
  "contact_email",
  "contact_tel",
  "contact_role",
  "contact_raw",
  "briefing_session",
  "compulsory_briefing",
  "briefing_datetime",
  "briefing_venue",
  "briefing_raw",
  "special_conditions",
  "has_special_conditions",
  "eligibility_notes",
  "captured_at",
].join(",")

const DOCUMENT_COLUMNS = [
  "id",
  "tender_ocid",
  "tender_no",
  "detail_url",
  "document_index",
  "document_title",
  "document_url",
  "file_name",
  "file_extension",
  "file_size_text",
  "file_size_kb",
  "document_source",
  "date_published",
  "date_modified",
  "downloaded_at",
  "document_hash",
].join(",")

const SITEMAP_COLUMNS = [
  "title",
  "title_snippet",
  "bid_description",
  "tender_no",
  "buyer_name",
  "department",
  "ocid",
  "detail_path",
  "published_at",
  "closing_at",
  "modified_at",
  "imported_at",
  "captured_at",
  "documents_count",
].join(",")

// Keep the existing public search usable while the new RPC migration rolls out.
const SEARCH_COLUMNS = [
  "tender_no",
  "title",
  "bid_description",
  "buyer_name",
  "department",
  "industry",
  "province",
  "tender_type",
] as const

const SORT_CONFIG: Record<
  Exclude<ListingSort, "relevance">,
  { column: "published_at" | "closing_at"; ascending: boolean }
> = {
  published_at_asc: { column: "published_at", ascending: true },
  published_at_desc: { column: "published_at", ascending: false },
  closing_at_asc: { column: "closing_at", ascending: true },
  closing_at_desc: { column: "closing_at", ascending: false },
}

type TenderListingResult = {
  items: TenderListingItem[]
  totalCount: number
  pageCount: number
  configMissing: boolean
  resolvedPage: number
}

export async function getTenderListing(params: ListingSearchParams): Promise<TenderListingResult> {
  if (!hasSupabasePublicConfig()) throw new Error("Public tender catalog unavailable")

  const supabase = createPublicClient()
  if (params.q) {
    const result = await getTenderSearchListing(supabase, params)
    if (result) return result
  }

  return getTenderTableListing(supabase, params)
}

async function getTenderTableListing(
  supabase: PublicClient,
  params: ListingSearchParams
): Promise<TenderListingResult> {
  const page = params.page
  const from = (page - 1) * LISTING_PAGE_SIZE
  const to = from + LISTING_PAGE_SIZE - 1
  const availabilityCutoff = getAvailabilityCutoff()
  let query = supabase
    .from("tenders")
    .select(LISTING_COLUMNS, { count: "exact" })
    .in("derived_status", ["open", "closing_today"])
    .gte("closing_at", availabilityCutoff)

  if (params.q) {
    const pattern = `%${params.q}%`
    query = query.or(SEARCH_COLUMNS.map((column) => `${column}.ilike.${pattern}`).join(","))
  }

  if (params.region) {
    query = query.eq("province", params.region)
  }

  if (params.buyer) {
    query = query.ilike("buyer_name", `%${params.buyer}%`)
  }

  const industryRawValues = getIndustryRawValues(params.industry)
  if (industryRawValues?.length) {
    query = query.in("industry", industryRawValues)
  }

  const tenderTypeRawValues = getTenderTypeRawValues(params.tenderType)
  if (tenderTypeRawValues?.length) {
    query = query.in("tender_type", tenderTypeRawValues)
  }

  const sort = SORT_CONFIG[params.sort === "relevance" ? "closing_at_asc" : params.sort]
  const { data, error, count } = await query
    .order(sort.column, {
      ascending: sort.ascending,
      nullsFirst: false,
    })
    .order("ocid", { ascending: true })
    .range(from, to)

  if (error?.code === "PGRST103" && page > 1) {
    // A saved page can fall outside the catalog as deadlines pass.
    const firstPage = await getTenderTableListing(supabase, { ...params, page: 1 })
    return { ...firstPage, resolvedPage: 1 }
  }
  if (error) throw new Error(error.message)

  const totalCount = count || 0

  return {
    items: (data || []) as unknown as TenderListingItem[],
    totalCount,
    pageCount: Math.ceil(totalCount / LISTING_PAGE_SIZE),
    configMissing: false,
    resolvedPage: page,
  }
}

type PublicClient = ReturnType<typeof createPublicClient>

type TenderSearchResponse = {
  items: TenderListingItem[]
  totalCount: number
}

async function getTenderSearchListing(
  supabase: PublicClient,
  params: ListingSearchParams
): Promise<TenderListingResult | null> {
  const { data, error } = await supabase.rpc("search_open_tenders", {
    p_query: params.q,
    p_province: params.region ?? null,
    p_buyer: params.buyer ?? null,
    p_industries: getIndustryRawValues(params.industry) ?? null,
    p_tender_types: getTenderTypeRawValues(params.tenderType) ?? null,
    p_sort: params.sort,
    p_limit: LISTING_PAGE_SIZE,
    p_offset: (params.page - 1) * LISTING_PAGE_SIZE,
  })

  // PGRST202 means PostgREST has not found this RPC in its schema cache yet.
  // Permission, validation and operational errors must still surface.
  if (error?.code === "PGRST202") return null
  if (error) throw new Error(error.message)

  const result = data as unknown as TenderSearchResponse | null
  const totalCount = result?.totalCount ?? 0

  if (params.page > 1 && (params.page - 1) * LISTING_PAGE_SIZE >= totalCount) {
    return getTenderSearchListing(supabase, { ...params, page: 1 })
  }

  return {
    items: result?.items ?? [],
    totalCount,
    pageCount: Math.ceil(totalCount / LISTING_PAGE_SIZE),
    configMissing: false,
    resolvedPage: params.page,
  }
}

export async function getTenderDetail(ocid: string) {
  if (!hasSupabasePublicConfig()) {
    return {
      tender: null,
      documents: [] as TenderDocument[],
      configMissing: true,
    }
  }

  const supabase = createPublicClient()
  const [{ data: tender, error }, { data: documents, error: documentsError }] = await Promise.all([
    supabase.from("tenders").select(DETAIL_COLUMNS).eq("ocid", ocid).maybeSingle(),
    supabase
      .from("tender_documents")
      .select(DOCUMENT_COLUMNS)
      .eq("tender_ocid", ocid)
      .order("document_index", { ascending: true }),
  ])

  if (error) throw new Error(error.message)
  if (documentsError) throw new Error(documentsError.message)

  return {
    tender: tender as unknown as TenderDetail | null,
    documents: (documents || []) as unknown as TenderDocument[],
    configMissing: false,
  }
}

export async function getTenderSitemapItems() {
  if (!hasSupabasePublicConfig())
    throw new Error("Public catalog configuration missing for sitemap")
  const supabase = createPublicClient()
  const cutoff = getAvailabilityCutoff()
  return collectSitemapBatches<TenderSitemapItem>(async (after) => {
    let query = supabase
      .from("tenders")
      .select(SITEMAP_COLUMNS)
      .in("derived_status", ["open", "closing_today"])
      .gte("closing_at", cutoff)
      .order("ocid", { ascending: true })
      .limit(500)
    if (after) query = query.gt("ocid", after)
    const { data, error } = await query
    if (error) throw new Error(`Tender sitemap read failed: ${error.code}`)
    return (data || []) as unknown as TenderSitemapItem[]
  })
}

export async function getLatestSuccessfulSyncRun() {
  if (!hasSupabasePublicConfig()) return null

  const supabase = createPublicClient()
  const { data } = await supabase
    .from("tender_sync_runs")
    .select("mode,status,completed_at,open_count,upserted_tender_count,message")
    .eq("status", "completed")
    .order("completed_at", { ascending: false })
    .limit(1)
    .maybeSingle()

  return data
}

export async function getRecentSyncRuns() {
  if (!hasSupabasePublicConfig()) return []

  const supabase = createPublicClient()
  const recentCutoff = new Date(Date.now() - 26 * 60 * 60 * 1_000).toISOString()
  const { data } = await supabase
    .from("tender_sync_runs")
    .select("mode,status,date_from,date_to,completed_at,open_count,upserted_tender_count,message")
    .in("status", ["completed", "failed"])
    .gte("completed_at", recentCutoff)
    .order("completed_at", { ascending: false })
    .limit(100)

  return data || []
}

function getAvailabilityCutoff() {
  return new Date().toISOString()
}

export async function getRelatedTenders(tender: TenderListingItem) {
  if (!hasSupabasePublicConfig() || !tender.buyer_name) return [] as TenderListingItem[]
  let query = createPublicClient()
    .from("tenders")
    .select(LISTING_COLUMNS)
    .eq("buyer_name", tender.buyer_name)
    .neq("ocid", tender.ocid)
    .in("derived_status", ["open", "closing_today"])
    .gt("closing_at", getAvailabilityCutoff())
  if (tender.industry) query = query.eq("industry", tender.industry)
  const { data, error } = await query
    .order("closing_at", { ascending: true })
    .order("ocid", { ascending: true })
    .limit(3)
  if (error) {
    console.error("seo_related_tenders_read_failed", { code: error.code })
    return [] as TenderListingItem[]
  }
  return (data || []) as unknown as TenderListingItem[]
}

/** Open tenders in the same category and province from other buyers. */
export async function getSimilarTenders(tender: TenderListingItem) {
  if (!hasSupabasePublicConfig() || !tender.industry) return [] as TenderListingItem[]
  let query = createPublicClient()
    .from("tenders")
    .select(LISTING_COLUMNS)
    .eq("industry", tender.industry)
    .neq("ocid", tender.ocid)
    .in("derived_status", ["open", "closing_today"])
    .gt("closing_at", getAvailabilityCutoff())
  if (tender.buyer_name) query = query.neq("buyer_name", tender.buyer_name)
  if (tender.province) query = query.eq("province", tender.province)
  const { data, error } = await query
    .order("closing_at", { ascending: true })
    .order("ocid", { ascending: true })
    .limit(3)
  if (error) {
    console.error("similar_tenders_read_failed", { code: error.code })
    return [] as TenderListingItem[]
  }
  return (data || []) as unknown as TenderListingItem[]
}

/** Open-catalogue size and notices published in the last 24 hours, for Discover. */
export async function getCatalogPulse() {
  if (!hasSupabasePublicConfig()) return null
  const supabase = createPublicClient()
  const cutoff = getAvailabilityCutoff()
  const since = new Date(Date.now() - 24 * 60 * 60 * 1_000).toISOString()
  const open = () =>
    supabase
      .from("tenders")
      .select("ocid", { count: "exact", head: true })
      .in("derived_status", ["open", "closing_today"])
      .gt("closing_at", cutoff)
  const [all, recent] = await Promise.all([open(), open().gte("published_at", since)])
  if (all.error || recent.error) {
    console.error("catalog_pulse_failed", { code: all.error?.code || recent.error?.code })
    return null
  }
  return { open: all.count ?? 0, publishedToday: recent.count ?? 0 }
}
