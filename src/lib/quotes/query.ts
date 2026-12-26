import { workspaceClient } from "@/lib/workspace/query"
import type { BidOutcome, BidStage } from "@/lib/workspace/types"
import { descriptiveWorkspaceTitle, type WorkspaceTitleSource } from "@/lib/workspace/titles"
import { DEFAULT_MARKUP_TIERS } from "./pricing"
import { canonicalLine } from "./lines"
import { QUOTE_LIST_FILTERS } from "./types"
import type { BidQuote, MarkupTier, Quote, QuoteBidLink, QuoteClient, QuoteCounts, QuoteLine, QuoteListPage, QuoteProfile, QuoteRevision } from "./types"

/**
 * A verified member of a workspace that has quotes switched on. The database
 * enforces the same rule through RLS; this check gives a clear "unavailable"
 * answer instead of an empty result.
 */
export async function quotesClient(companyId: string) {
  const client = await workspaceClient(companyId)
  if (!client) return null
  const { data, error } = await client.supabase
    .from("company_memberships")
    .select("role,companies!inner(quotes_enabled)")
    .eq("company_id", client.companyId)
    .eq("user_id", client.user.id)
    .maybeSingle()
  const company = data?.companies as unknown as { quotes_enabled?: boolean } | null | undefined
  if (error || !company?.quotes_enabled) return null
  return { ...client, owner: data?.role === "owner" }
}

export type QuotesClient = NonNullable<Awaited<ReturnType<typeof quotesClient>>>

const PROFILE_COLUMNS =
  "company_id,business_name,registration_number,vat_number,email,phone,address,logo_data_url,next_number,validity_days,vat_registered,vat_rate,markup_tiers,tier_floor,round_to_rand,low_margin_percent,payment_details,default_notes"

export function defaultQuoteProfile(companyId: string): QuoteProfile {
  return {
    company_id: companyId,
    business_name: "",
    registration_number: "",
    vat_number: "",
    email: "",
    phone: "",
    address: "",
    logo_data_url: null,
    next_number: 1,
    validity_days: 30,
    vat_registered: false,
    vat_rate: 15,
    markup_tiers: DEFAULT_MARKUP_TIERS,
    tier_floor: true,
    round_to_rand: true,
    low_margin_percent: 10,
    payment_details: "",
    default_notes: ""
  }
}

export function normalizeProfile(row: Record<string, unknown>): QuoteProfile {
  return {
    ...(row as unknown as QuoteProfile),
    next_number: Number(row.next_number),
    validity_days: Number(row.validity_days),
    vat_rate: Number(row.vat_rate),
    low_margin_percent: Number(row.low_margin_percent),
    markup_tiers: (row.markup_tiers as MarkupTier[]).map((tier) => ({
      up_to: tier.up_to === null ? null : Number(tier.up_to),
      percent: Number(tier.percent)
    }))
  }
}

export function normalizeQuote(row: Record<string, unknown>): Quote {
  return {
    ...(row as unknown as Quote),
    number: Number(row.number),
    revision: Number(row.revision ?? 1),
    workspace_bid_id: (row.workspace_bid_id as string | null | undefined) ?? null,
    version: Number(row.version),
    vat_rate: row.vat_rate === null || row.vat_rate === undefined ? null : Number(row.vat_rate),
    cost_cents: Number(row.cost_cents),
    subtotal_cents: Number(row.subtotal_cents),
    vat_cents: Number(row.vat_cents),
    total_cents: Number(row.total_cents),
    lines: ((row.lines as QuoteLine[]) || []).map(canonicalLine)
  }
}

export async function readQuoteProfile(client: QuotesClient): Promise<QuoteProfile> {
  const { data, error } = await client.supabase
    .from("workspace_quote_profiles")
    .select(PROFILE_COLUMNS)
    .eq("company_id", client.companyId)
    .maybeSingle()
  if (error) throw new Error("Quote settings could not be loaded")
  return data ? normalizeProfile(data) : defaultQuoteProfile(client.companyId)
}

/** The two settings the list needs, without the logo. */
export async function readQuoteListSettings(client: QuotesClient) {
  const { data, error } = await client.supabase
    .from("workspace_quote_profiles")
    .select("business_name,low_margin_percent")
    .eq("company_id", client.companyId)
    .maybeSingle()
  if (error) throw new Error("Quote settings could not be loaded")
  return {
    configured: Boolean(data?.business_name),
    lowMarginPercent: data ? Number(data.low_margin_percent) : defaultQuoteProfile(client.companyId).low_margin_percent
  }
}

export async function readQuotes(
  client: QuotesClient,
  params: { q: string; status: string; page: number }
): Promise<QuoteListPage> {
  const { data, error } = await client.supabase.rpc("list_workspace_quotes", {
    p_company_id: client.companyId,
    p_q: params.q,
    p_status: params.status,
    p_page: params.page
  })
  if (error) throw new Error("Quotes could not be loaded")
  const page = data as QuoteListPage
  return {
    total: Number(page.total),
    items: page.items.map((item) => ({
      ...item,
      number: Number(item.number),
      revision: Number(item.revision ?? 1),
      workspace_bid_id: item.workspace_bid_id ?? null,
      version: Number(item.version),
      cost_cents: Number(item.cost_cents),
      subtotal_cents: Number(item.subtotal_cents),
      total_cents: Number(item.total_cents)
    }))
  }
}

/** How many quotes each status filter would list, for the current search. */
export async function readQuoteCounts(client: QuotesClient, q: string): Promise<QuoteCounts> {
  const totals = await Promise.all(
    QUOTE_LIST_FILTERS.map(async (status) => {
      // The function's last page is past the end, so this returns the total without rows.
      const { data, error } = await client.supabase.rpc("list_workspace_quotes", { p_company_id: client.companyId, p_q: q, p_status: status, p_page: 2000 })
      if (error) throw new Error("Quotes could not be counted")
      return [status, Number((data as QuoteListPage).total)] as const
    })
  )
  return Object.fromEntries(totals) as QuoteCounts
}

export async function readQuote(client: QuotesClient, id: string): Promise<Quote | null> {
  const { data, error } = await client.supabase
    .from("workspace_quotes")
    .select("*")
    .eq("company_id", client.companyId)
    .eq("id", id)
    .maybeSingle()
  if (error) throw new Error("Quote could not be loaded")
  return data ? normalizeQuote(data) : null
}

/**
 * Whole quotes with the settings they print with, to check or download several.
 * Quotes that are gone, or belong to another workspace, are left out. `closings`
 * holds the closing time of each bid they price.
 */
export async function readQuotesWhole(client: QuotesClient, ids: string[]) {
  const [quotes, profile] = await Promise.all([
    client.supabase.from("workspace_quotes").select("*").eq("company_id", client.companyId).in("id", ids),
    readQuoteProfile(client)
  ])
  if (quotes.error) throw new Error("Quotes could not be loaded")
  const whole = (quotes.data || []).map(normalizeQuote)
  const bidIds = [...new Set(whole.flatMap((quote) => quote.workspace_bid_id ?? []))]
  const closings: Record<string, string | null> = {}
  if (bidIds.length) {
    const { data, error } = await client.supabase.from("workspace_bids").select("id,tender_ocid,tender_snapshot").eq("company_id", client.companyId).in("id", bidIds)
    if (error) throw new Error("Bids could not be loaded")
    for (const bid of await bidLinks(client, (data || []) as BidRow[])) closings[bid.id] = bid.closing_at ?? null
  }
  return { quotes: whole, profile, closings }
}

type BidRow = { id: string; tender_ocid: string; tender_snapshot: Record<string, unknown> | null; stage?: string; outcome?: string | null; version?: number }

type BidSource = WorkspaceTitleSource & { closing_at: string | null }

function bidLink(row: BidRow, source?: BidSource): QuoteBidLink {
  const snapshot = row.tender_snapshot || {}
  const text = (key: string) => (typeof snapshot[key] === "string" && (snapshot[key] as string).trim()) || null
  // The board's title: the tender's description when the tender is still
  // listed; eTenders snapshots often hold only the reference as "title".
  const title = descriptiveWorkspaceTitle(source, text("title")) || text("tender_no") || "Saved tender"
  return {
    id: row.id,
    title,
    tender_no: text("tender_no"),
    buyer_name: text("buyer_name"),
    // Same order as create_workspace_quote: the live tender has extensions.
    closing_at: source ? source.closing_at : text("closing_at"),
    ...(row.stage ? { stage: row.stage as BidStage, outcome: (row.outcome ?? null) as BidOutcome | null, version: Number(row.version) } : {})
  }
}

/** Bid links with the same descriptive titles the board shows. */
async function bidLinks(client: QuotesClient, rows: BidRow[]): Promise<QuoteBidLink[]> {
  const ids = Array.from(new Set(rows.map((row) => row.tender_ocid))).slice(0, 200)
  let sources: BidSource[] = []
  if (ids.length) {
    const { data, error } = await client.supabase.from("tenders").select("ocid,bid_description,title_snippet,title,closing_at").in("ocid", ids).limit(200)
    if (!error) sources = (data || []) as BidSource[]
  }
  const byOcid = new Map(sources.map((source) => [source.ocid, source]))
  return rows.map((row) => bidLink(row, byOcid.get(row.tender_ocid)))
}

export async function readQuoteClients(client: QuotesClient): Promise<QuoteClient[]> {
  const { data, error } = await client.supabase
    .from("workspace_quote_clients")
    .select("id,name,email,address")
    .eq("company_id", client.companyId)
    .order("name")
    .limit(1000)
  if (error) throw new Error("Clients could not be loaded")
  return (data || []) as QuoteClient[]
}

/** What the editor shows around a quote: its other revisions and its bid. */
export async function readQuoteContext(client: QuotesClient, quote: Quote) {
  const [revisions, bid] = await Promise.all([
    client.supabase
      .from("workspace_quotes")
      .select("id,revision,status,issue_date,total_cents")
      .eq("company_id", client.companyId)
      .eq("number", quote.number)
      .order("revision"),
    quote.workspace_bid_id
      ? client.supabase.from("workspace_bids").select("id,tender_ocid,tender_snapshot,stage,outcome,version").eq("company_id", client.companyId).eq("id", quote.workspace_bid_id).maybeSingle()
      : Promise.resolve({ data: null, error: null })
  ])
  if (revisions.error || bid.error) throw new Error("Quote could not be loaded")
  return {
    revisions: (revisions.data || []).map((row) => ({ ...row, revision: Number(row.revision), total_cents: Number(row.total_cents) })) as QuoteRevision[],
    bid: bid.data ? (await bidLinks(client, [bid.data as BidRow]))[0] : null
  }
}

/** Quotes linked to one bid, newest first. */
export async function readBidQuotes(client: QuotesClient, bidId: string): Promise<BidQuote[]> {
  const { data, error } = await client.supabase
    .from("workspace_quotes")
    .select("id,number,revision,status,issue_date,valid_until,total_cents,version")
    .eq("company_id", client.companyId)
    .eq("workspace_bid_id", bidId)
    .order("number", { ascending: false })
    .order("revision", { ascending: false })
    .limit(50)
  if (error) throw new Error("Quotes could not be loaded")
  return (data || []).map((row) => ({ ...row, number: Number(row.number), revision: Number(row.revision), total_cents: Number(row.total_cents), version: Number(row.version) })) as BidQuote[]
}

/** The latest quote on each bid, for chips on the board and list. */
export async function readBidQuoteMap(client: QuotesClient): Promise<Record<string, BidQuote>> {
  const { data, error } = await client.supabase
    .from("workspace_quotes")
    .select("id,number,revision,status,issue_date,valid_until,total_cents,version,workspace_bid_id")
    .eq("company_id", client.companyId)
    .not("workspace_bid_id", "is", null)
    .order("number", { ascending: false })
    .order("revision", { ascending: false })
    .limit(500)
  if (error) throw new Error("Quotes could not be loaded")
  const map: Record<string, BidQuote> = {}
  for (const row of data || []) {
    const bid = row.workspace_bid_id as string
    if (map[bid]) continue
    map[bid] = { id: row.id, number: Number(row.number), revision: Number(row.revision), status: row.status, issue_date: row.issue_date, valid_until: row.valid_until, total_cents: Number(row.total_cents), version: Number(row.version) } as BidQuote
  }
  return map
}

/** Bids a quote can be linked to: everything not archived, most recent first. */
export async function readBidOptions(client: QuotesClient): Promise<QuoteBidLink[]> {
  const { data, error } = await client.supabase
    .from("workspace_bids")
    .select("id,tender_ocid,tender_snapshot")
    .eq("company_id", client.companyId)
    .is("archived_at", null)
    .order("updated_at", { ascending: false })
    .limit(200)
  if (error) throw new Error("Bids could not be loaded")
  return bidLinks(client, (data || []) as BidRow[])
}
