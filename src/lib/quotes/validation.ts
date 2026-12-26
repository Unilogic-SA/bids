import { z } from "zod"
import { QUOTE_BATCH, QUOTE_READ_LIMIT } from "./bulk"
import { QUOTE_LIST_FILTERS, QUOTE_STATUSES } from "./types"

const cents = z.number().int().min(0).max(100_000_000_000)
const isoDate = z.iso.date()

export const quoteLineSchema = z
  .object({
    id: z.uuid(),
    item: z.string().max(300),
    description: z.string().max(2000),
    quantity: z
      .number()
      .positive()
      .max(1_000_000)
      .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, "Quantity allows two decimals"),
    unit_cost_cents: cents,
    unit_price_cents: cents,
    markup_percent: z.number().min(-100).max(100000).nullable(),
    pricing: z.enum(["tier", "markup", "price"]),
    supplier: z.string().max(200).optional()
  })
  .strict()

export const quoteLinesSchema = z
  .array(quoteLineSchema)
  .max(100, "A quote can have up to 100 lines")
  .refine((lines) => new Set(lines.map((line) => line.id)).size === lines.length, "Quote lines must be unique")

export const quotePatchSchema = z
  .object({
    status: z.enum(QUOTE_STATUSES).optional(),
    issue_date: isoDate.optional(),
    valid_until: isoDate.nullable().optional(),
    subject: z.string().max(500).optional(),
    client_name: z.string().max(200).optional(),
    client_email: z.string().max(254).optional(),
    client_address: z.string().max(1000).optional(),
    notes: z.string().max(2000).optional(),
    vat_rate: z.number().min(0).max(100).nullable().optional(),
    lines: quoteLinesSchema.optional(),
    workspace_bid_id: z.uuid().nullable().optional()
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, "No changes supplied")
  .refine(
    (value) => !value.issue_date || !value.valid_until || value.valid_until >= value.issue_date,
    "Valid until cannot be before the quote date"
  )

/** Quotes changed together, each at the version that was on screen. */
export const quoteRefsSchema = z
  .array(z.object({ id: z.uuid(), version: z.number().int().min(1) }).strict())
  .min(1)
  .max(QUOTE_BATCH)
  .refine((refs) => new Set(refs.map((ref) => ref.id)).size === refs.length, "Each quote can be changed once")

/** "id,id,id" from the address. */
export const quoteIdsSchema = z
  .string()
  .transform((value) => [...new Set(value.split(","))])
  .pipe(z.array(z.uuid()).min(1).max(QUOTE_READ_LIMIT))

export const markupTiersSchema = z
  .array(z.object({ up_to: cents.nullable(), percent: z.number().min(0).max(1000) }).strict())
  .min(1)
  .max(8)
  .refine((tiers) => tiers.at(-1)?.up_to === null, "The last tier must have no upper limit")
  .refine(
    (tiers) => tiers.slice(0, -1).every((tier, index) => tier.up_to !== null && tier.up_to > (index === 0 ? 0 : (tiers[index - 1].up_to ?? 0))),
    "Tier limits must increase"
  )

export const quoteProfileSchema = z
  .object({
    business_name: z.string().trim().max(200),
    registration_number: z.string().trim().max(100),
    vat_number: z.string().trim().max(50),
    email: z.string().trim().max(254),
    phone: z.string().trim().max(50),
    address: z.string().trim().max(1000),
    logo_data_url: z
      .string()
      .max(300000, "The logo is too large")
      .regex(/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/, "Use a PNG or JPEG logo")
      .nullable(),
    next_number: z.number().int().min(1).max(999_999_998),
    validity_days: z.number().int().min(0).max(365),
    vat_registered: z.boolean(),
    vat_rate: z.number().min(0).max(100),
    markup_tiers: markupTiersSchema,
    tier_floor: z.boolean(),
    round_to_rand: z.boolean(),
    low_margin_percent: z.number().min(0).max(100),
    payment_details: z.string().trim().max(1000),
    default_notes: z.string().trim().max(2000)
  })
  .strict()
  .refine((value) => !value.vat_registered || value.vat_number.length > 0, "Add your VAT number, or untick VAT registered.")

export const quoteListParamsSchema = z.object({
  q: z.string().max(200).catch(""),
  status: z.enum(["all", ...QUOTE_LIST_FILTERS]).catch("all"),
  page: z.coerce.number().int().min(1).max(2000).catch(1)
})

export const quoteClientSchema = z
  .object({
    name: z.string().trim().min(1, "Enter the client’s name").max(200),
    email: z.string().trim().max(254),
    address: z.string().max(1000)
  })
  .strict()
