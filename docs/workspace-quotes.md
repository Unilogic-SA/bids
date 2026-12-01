# Workspace quotes

Quotes live under Workspace (`/workspace/quotes`). A quote belongs to the
workspace (`companies` row), exactly like bids, and every verified member can
create and edit quotes. Only the workspace owner changes quote settings.

## Turning quotes on

Quotes are off for every workspace. A trusted operator turns them on per
workspace; there is no customer-facing switch:

```sql
update public.companies set quotes_enabled = true where id = '<workspace id>';
```

RLS on `workspace_quotes` and `workspace_quote_profiles` checks the flag, so
turning it off hides the data without deleting it. The account snapshot reads
the flag with a separate, failure-tolerant query: if it fails (or the migration
is not applied yet) Quotes is hidden and the rest of the account still loads.

## Deploy order

1. Apply `supabase/migrations/20261201120000_workspace_quotes.sql` (additive:
   one new `companies` column, two new tables, functions and policies).
2. Deploy the application.
3. Set `quotes_enabled` for the workspaces that should see Quotes.

Rolling back the application is safe; the tables simply go unused.

## Data model

- `workspace_quote_profiles`: one row per workspace. From details and logo
  (a downscaled PNG/JPEG data URL, at most ~300 KB), next quote number, default
  validity, VAT, markup tiers (cents, ascending, last open), the no-step-down
  floor, rounding and the low-margin warning.
- `workspace_quotes`: client snapshot, dates, status, notes, `vat_rate` (null =
  no VAT) and `lines` (jsonb, at most 100). Each line stores the supplier unit
  cost, the customer unit price and how the price was set (`tier`, `markup` or
  `price`), so a sent quote reprints identically even after tiers change.
  Totals are recomputed by a trigger on every write.

Money is integer cents. Quantities allow two decimals. Line amounts are
`round(quantity × unit price)`; the browser uses the same rounding
(`src/lib/quotes/pricing.ts`).

Numbers come from `app_private.claim_quote_number`, the only `security definer`
function: it checks live membership, locks the profile row and skips numbers
already used, so concurrent creates never share a number. Edits use the same
optimistic `version` check as bids.

## Pricing

The default tiers are the commercial calculator's, by unit cost: under R10 000
25%, to R50 000 20%, to R250 000 15%, above 12%, rounded to the nearest rand.
With the floor on (default), an item just above a tier limit never sells for
less than the dearest item of the tier below. Any line can instead use a typed
markup % or a typed unit price; the other value follows.

## PDF

The PDF is drawn in the browser with jsPDF (loaded only when someone clicks
Download PDF) from `customerQuote()`, which carries only customer-facing fields:
cost, markup, supplier and margin cannot reach it. The layout follows the
existing Unilogic quote and embeds Public Sans (SIL OFL, `public/fonts/quote`).
No Worker CPU is used for PDFs.
