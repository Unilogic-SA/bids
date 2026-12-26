import type { BidOutcome, BidStage } from "@/lib/workspace/types"
export const QUOTE_STATUSES = ["draft", "sent", "accepted", "declined"] as const
export type QuoteStatus = (typeof QUOTE_STATUSES)[number]
/** The list's status filter, in menu order. "expired" is sent and past Valid until. */
export const QUOTE_LIST_FILTERS = ["draft", "sent", "expired", "accepted", "declined"] as const
export const QUOTE_STATUS_LABELS: Record<QuoteStatus, string> = {
  draft: "Draft",
  sent: "Sent",
  accepted: "Accepted",
  declined: "Declined"
}

/** Ascending exclusive upper bounds in cents; the last tier is open (null). */
export type MarkupTier = { up_to: number | null; percent: number }

/**
 * How a line's sell price was set: from the tier table, from a typed markup %,
 * or from a typed unit sell price (markup then follows from the price).
 */
export type LinePricing = "tier" | "markup" | "price"

export type QuoteLine = {
  id: string
  item: string
  description: string
  quantity: number
  unit_cost_cents: number
  unit_price_cents: number
  markup_percent: number | null
  pricing: LinePricing
  supplier?: string
}

export type QuoteProfile = {
  company_id: string
  business_name: string
  registration_number: string
  vat_number: string
  email: string
  phone: string
  address: string
  logo_data_url: string | null
  next_number: number
  validity_days: number
  vat_registered: boolean
  vat_rate: number
  markup_tiers: MarkupTier[]
  tier_floor: boolean
  round_to_rand: boolean
  low_margin_percent: number
  payment_details: string
  default_notes: string
}
export type QuoteProfileInput = Omit<QuoteProfile, "company_id">

export type Quote = {
  id: string
  company_id: string
  number: number
  status: QuoteStatus
  issue_date: string
  valid_until: string | null
  subject: string
  client_name: string
  client_email: string
  client_address: string
  notes: string
  vat_rate: number | null
  lines: QuoteLine[]
  cost_cents: number
  subtotal_cents: number
  vat_cents: number
  total_cents: number
  sent_at: string | null
  /** Optional link to a bid in the same workspace. */
  workspace_bid_id: string | null
  /** 1 for the original; a revision keeps the number and counts up. */
  revision: number
  version: number
  created_at: string
  updated_at: string
}

export type QuotePatch = Partial<
  Pick<
    Quote,
    | "status"
    | "issue_date"
    | "valid_until"
    | "subject"
    | "client_name"
    | "client_email"
    | "client_address"
    | "notes"
    | "vat_rate"
    | "lines"
    | "workspace_bid_id"
  >
>

export type QuoteSummary = Pick<
  Quote,
  | "id"
  | "number"
  | "revision"
  | "workspace_bid_id"
  | "status"
  | "issue_date"
  | "valid_until"
  | "subject"
  | "client_name"
  | "cost_cents"
  | "subtotal_cents"
  | "total_cents"
  | "version"
  | "updated_at"
>
export type QuoteCounts = Record<(typeof QUOTE_LIST_FILTERS)[number], number>
export type QuoteListPage = { items: QuoteSummary[]; total: number }

export type QuoteResult =
  | { ok: true; quote: Quote }
  | {
      ok: false
      code: "invalid" | "unauthorized" | "conflict" | "unavailable"
      message: string
      quote?: Quote
    }
/** What a change to several quotes did to each one. `quote` is null once deleted. */
export type QuoteChange = { id: string; ok: true; quote: QuoteSummary | null } | { id: string; ok: false; message: string }
export type QuoteChanges = { ok: true; changes: QuoteChange[] } | { ok: false; message: string }
export type ProfileResult =
  | { ok: true; profile: QuoteProfile }
  | { ok: false; code: "invalid" | "unauthorized" | "unavailable"; message: string }

/** A saved client (address book entry) in a workspace. */
export type QuoteClient = { id: string; name: string; email: string; address: string }

/** The bid a quote belongs to, as shown on the quote. */
export type QuoteBidLink = {
  id: string
  title: string
  tender_no: string | null
  buyer_name: string | null
  /** When the bid closes (ISO timestamp): the live tender's, else the saved snapshot's. */
  closing_at?: string | null
  /** Present on the quote's own bid, so the editor can offer to move it. */
  stage?: BidStage
  outcome?: BidOutcome | null
  version?: number
}

/** Other revisions of the same quote number. */
export type QuoteRevision = Pick<Quote, "id" | "revision" | "status" | "issue_date" | "total_cents">

/** A quote as listed on a bid. */
export type BidQuote = Pick<Quote, "id" | "number" | "revision" | "status" | "issue_date" | "valid_until" | "total_cents" | "version">
