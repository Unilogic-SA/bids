import { workspaceClient } from "@/lib/workspace/query"
import { DEFAULT_MARKUP_TIERS } from "./pricing"
import type { MarkupTier, Quote, QuoteLine, QuoteListPage, QuoteProfile } from "./types"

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
    version: Number(row.version),
    vat_rate: row.vat_rate === null || row.vat_rate === undefined ? null : Number(row.vat_rate),
    cost_cents: Number(row.cost_cents),
    subtotal_cents: Number(row.subtotal_cents),
    vat_cents: Number(row.vat_cents),
    total_cents: Number(row.total_cents),
    lines: ((row.lines as QuoteLine[]) || []).map((line) => ({
      ...line,
      quantity: Number(line.quantity),
      unit_cost_cents: Number(line.unit_cost_cents),
      unit_price_cents: Number(line.unit_price_cents),
      markup_percent: line.markup_percent === null ? null : Number(line.markup_percent)
    }))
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
      version: Number(item.version),
      cost_cents: Number(item.cost_cents),
      subtotal_cents: Number(item.subtotal_cents),
      total_cents: Number(item.total_cents)
    }))
  }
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
