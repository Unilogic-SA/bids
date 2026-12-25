# Workspace quotes

Quotes live under Workspace (`/workspace/quotes`). A quote belongs to the
workspace (`companies` row), exactly like bids, and every verified member can
create and edit quotes. Only the workspace owner changes quote settings.

## Availability

Quotes are on for every workspace, including new ones (since 2 December 2026).
`companies.quotes_enabled` stays as a per-workspace kill switch that only a
trusted operator can change:

```sql
update public.companies set quotes_enabled = false where id = '<workspace id>';
```

RLS on every quote table checks the flag, so turning it off hides the data
without deleting it. The account snapshot reads
the flag with a separate, failure-tolerant query: if it fails (or the migration
is not applied yet) Quotes is hidden and the rest of the account still loads.

## Deploy order

1. Apply the migrations in order: `20261201120000_workspace_quotes.sql`,
   `20261201170000_stop_conflict_retry_loop.sql`,
   `20261202090000_quotes_phase_two.sql` (bids, revisions, clients, on for all),
   `20261202180000_quotes_guard_rails.sql` (lock once sent),
   `20261211170000_quotes_safer_records.sql` (only drafts delete; expired filter),
   `20261211230000_quotes_bid_aware_dates.sql` (validity from closing; draft
   quote in the closing reminder; needs `20261211221500_todo_reminders.sql`).
2. Deploy the application. The safer-records migration must be applied first:
   the list's Expired filter calls it.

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
  Totals are recomputed by a trigger on every write. A save that changes
  nothing is a no-op: the version does not move.
- `workspace_bid_id` (optional) links a quote to a bid in the same workspace.
  Deleting the bid keeps the quote and clears the link.
- `revision` (1 for the original): a revision keeps the number, so the key is
  `(company_id, number, revision)`. The list shows the latest revision of each
  number; the editor switches between them.
- Statuses: draft, sent, accepted, declined. A quote that left draft is
  locked: only its status and bid link change. **Expired** is not stored: it
  is a sent quote past Valid until in South Africa. The list filter treats it
  as its own status (All, Draft, Sent, Expired, Accepted, Declined), so Sent
  means sent and not expired.
- Only drafts can be deleted. `delete_workspace_quote` raises `Quote is locked`
  (22023) for any other status and the delete policy has the same rule. The
  editor disables **Delete quote** until the quote is moved back to draft.
- `workspace_quote_clients`: saved clients per workspace, unique by name in any
  case, editable by every member.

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

## The list

The list is built from the same parts as Bids and To-dos (`table-view.tsx`, see
`DESIGN.md`). A status changes in place, each row has a menu (open, download PDF,
new revision, duplicate, delete), and ticked quotes can be changed together
(`use-quote-changes.tsx`):

- **Status.** Draft to Sent reads the quotes whole (`?ids=`, up to 50) and runs
  the readiness check on each. Ones with a blocker stay drafts and stay ticked, and
  the dialog names what to fix; a warning several quotes share is said once. Back
  to draft asks first. Everything else saves at once and offers Undo, except back
  to draft, which clears the sent date.
- **Download PDFs.** The same check, then one PDF, or a zip of them for several.
  Made in the browser like the editor's.
- **Delete.** Drafts only, after a confirmation that says how many stay.

A change goes to the server in batches of 10 (`updateQuoteStatuses`,
`deleteQuotes`), which keeps one request inside Cloudflare's 50 calls out. Each
quote is saved on its own through the same database functions as in the editor, at
the version on screen, so membership, the lock and someone else's newer change are
checked for every one. One that fails doesn't stop the rest: it stays ticked, and
the bar says why.

## Working with bids

A bid's panel lists its quotes and has **Create quote**, which fills the
client with the tender's buyer and the subject with the tender number and
title. In the editor, the quote's bid can be linked, changed or unlinked, and
its closing date shows beside it ("Closes 12 Dec 2026").

A quote for a bid stays valid until the buyer evaluates it: when the bid's
closing date is today or later in South Africa, a new quote, copy or revision
gets Valid until = closing date + the days in Quote settings; otherwise today +
those days. The closing date is the live tender's (which has extensions), else
the one saved with the bid when the tender has left the catalog. Existing
quotes keep their dates. The bell's closing reminder names the bid's quote
while it is still a draft (see `docs/activity-inbox.md`).

Recording a bid's outcome offers to move its latest quote along when that
quote is Sent: "Also mark Quote 110958 as accepted" for Won, "as declined" for
Unsuccessful, Not bidding or Withdrawn, ticked by default. The outcome saves
first; the quote then changes at the version the board read. If that fails
(someone changed the quote meanwhile), the outcome stays and a toast says to
open the quote. Drafts, settled quotes, bids without a quote and undoing an
outcome leave the quote alone (`src/lib/quotes/outcome.ts`). While the board's
quote list is still loading, or if it failed to load, the dialog says it
couldn't check the bid's quote instead of offering nothing.

## The copy on the bid

When a quote linked to a bid is marked as Sent, its PDF is saved to the bid's Files
("Quote 110958 sent 25 Dec 2026 09.15.pdf"), so the team keeps what the buyer got.
`src/components/quotes/sent-copies.ts` runs it and `src/lib/quotes/sent-copy.ts`
holds the rules. The editor, a row, the ticked quotes and "Mark as sent" after a
download all use it.

- The PDF is drawn in the browser from the quote the database saved, which is locked
  from then on, so edits made just before sending are in it.
- It runs after the status is saved and never holds it up. The toast that says the
  quote is sent also says how the copy went, and a failed one stays with **Try again**.
- The file's id comes from the bid, the quote and `sent_at`, so one send is one file
  however often it is tried, and from any tab.
- A quote moved back to draft and sent again gets a second file; the first stays. A
  revision is named "Rev 2".
- **Undo** on the toast deletes the copy it made, because the quote was not sent.
  Moving back to draft from the menu keeps it.
- Going to another page doesn't stop it. Closing the tab does, so the browser asks first.
- Linking a bid to a quote that is already sent saves nothing.

## Editor tools

- **Paste lines**: rows copied from Excel or Google Sheets (tab separated), read
  by a header row or as Item / Description / Quantity / Unit cost. Priced by
  tier (`src/lib/quotes/tools.ts`).
- **Target total**: one markup across every costed line so the selling price
  lands as close as rounding allows to the amount typed.
- **New revision**: for a quote already sent; the original stays as it was.

## Lines on a phone

Below the `md` breakpoint the line grid would need sideways scrolling, so each
line shows as one row instead: item, quantity × unit price, amount and the Low
margin flag. Tapping a row opens a drawer with that line's fields in one column
and Move up, Move down, Duplicate line and Delete line. Edits save automatically,
the same as the grid. **Add line** opens the new line's drawer on a
phone. A quote that is not a draft opens the drawer read-only. From `md` up the
grid is unchanged (`src/components/quotes/quote-lines.tsx`).

## Autosave

The editor compares lines in one canonical shape (`src/lib/quotes/lines.ts`).
Postgres returns jsonb keys in its own order; comparing raw JSON made the
editor re-save one quote 789 times on 1 December 2026. If a save ever leaves
the same changes behind, the editor stops and shows "Not saved" instead of
saving again.

## PDF

The PDF is drawn in the browser with jsPDF (loaded only when someone clicks
Download PDF) from `customerQuote()`, which carries only customer-facing fields:
cost, markup, supplier and margin cannot reach it. The layout follows the
existing Unilogic quote and embeds Public Sans (SIL OFL, `public/fonts/quote`).
No Worker CPU is used for PDFs.

Lines are numbered (`#` column) on the PDF and the preview. With VAT on, the
last totals row reads **Total incl. VAT**. With VAT off, it reads **Total**;
a business that isn't VAT registered also gets a muted **Not registered for
VAT** line under it (`vatNote`).

## Readiness check

Before **Download PDF** and **Mark as sent**, `quoteReadiness()`
(`src/lib/quotes/readiness.ts`) lists blockers (client name, a priced line,
named lines, valid until after the quote date) and warnings. Warnings never
block. Among them: VAT added without a VAT number, VAT off for a VAT-registered
business (`vat-off`), low margins, lines without a cost, a missing client email
(not shown before a PDF), a client email that fails a simple name@domain.tld
check (`email-format`, which also marks the field red), and a past Valid until.
For a quote linked to a bid with a closing date: a quote dated after the bid
closed (`after-closing`) or a Valid until before closing
(`valid-before-closing`).
