---
name: OpenBids
description: Confident, data-forward South African procurement interface
preset: b1Zzra9z6
colors:
  background: "oklch(1 0 0)"
  foreground: "oklch(0.255 0.035 262)"
  canvas: "oklch(0.974 0.008 262)"
  link: "oklch(0.45 0.17 264)"
  primary: "oklch(0.488 0.243 264.376)"
  primary-foreground: "oklch(0.97 0.014 254.604)"
  chart-1: "oklch(0.809 0.105 251.813)"
  secondary: "oklch(0.967 0.001 286.375)"
  secondary-foreground: "oklch(0.21 0.006 285.885)"
  muted: "oklch(0.97 0 0)"
  muted-foreground: "oklch(0.49 0.03 262)"
  border: "oklch(0.912 0.012 262)"
  input: "oklch(0.89 0.014 262)"
  ring: "oklch(0.62 0.12 262)"
  destructive: "oklch(0.577 0.245 27.325)"
  warning: "oklch(0.555 0.135 58)"
  warning-subtle: "oklch(0.97 0.035 85)"
  success: "oklch(0.52 0.12 158)"
  success-subtle: "oklch(0.97 0.03 160)"
  info: "oklch(0.52 0.09 200)"
  info-subtle: "oklch(0.97 0.022 205)"
  card: "oklch(1 0 0)"
  popover: "oklch(1 0 0)"
  dark-background: "oklch(0.17 0.014 262)"
  dark-foreground: "oklch(0.96 0.008 262)"
  dark-primary: "oklch(0.424 0.199 265.638)"
  dark-primary-foreground: "oklch(0.97 0.014 254.604)"
  dark-muted-foreground: "oklch(0.73 0.022 262)"
  dark-border: "oklch(1 0 0 / 10%)"
  dark-destructive: "oklch(0.704 0.191 22.216)"
typography:
  display:
    fontFamily: Inter
    fontSize: "clamp(2rem, 1.55rem + 1.6vw, 2.625rem)"
    fontWeight: 700
    letterSpacing: "-0.028em"
  heading:
    fontFamily: Inter
  body:
    fontFamily: Inter
  mono:
    fontFamily: Geist Mono
rounded:
  sm: 0.375rem
  md: 0.5rem
  lg: 0.625rem
spacing:
  1: 0.25rem
  2: 0.5rem
  3: 0.75rem
  4: 1rem
  5: 1.25rem
  6: 1.5rem
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.md}"
    height: 1.75rem
  input:
    rounded: "{rounded.md}"
    height: 1.75rem
---

# Design System: OpenBids

## Overview

OpenBids is a procurement interface where every record says, at a glance,
what it is, how long is left and who is behind it, and where provinces,
categories and buyers are places you can walk between.

**Direction (owner decision, 29 November 2026).** The owner chose
[Stotles](https://www.stotles.com) as the north star for look, feel and
behaviour, within the features and data OpenBids already has. This replaces
the earlier "restraint in the spirit of Linear, Vercel and Notion" brief
where the two conflict: a real display type tier, slate-navy ink, tinted
bands, status-and-time tags, data as texture (counts, bars, big figures) and
in-context prompts for signed-out visitors. Do not copy Stotles' branding,
typeface, illustrations or assets, and never invent data the feed lacks
(contract values, suppliers, award history, alerts).

The shadcn preset **`b1Zzra9z6`** (Mira, blue, Inter, medium radius, Tabler
icons) remains the component foundation. Where this file and the preset
differ, this file wins: ink and greys are tinted, public pages use larger
type than Mira's defaults, and filters on Discover are set at 13px.

## Colors

Normative source: `src/app/globals.css`. Edit tokens there, never in components.
Ink, greys and borders are tinted toward the brand blue (hue 262), so text reads
as slate navy, not black.

| Role | Token | Use |
| --- | --- | --- |
| Brand and action | `primary` | Primary buttons, the logo mark, the next step on a timeline, the preparing stage. Never urgency. |
| Record titles | `link` | Tender titles and table rows that open a record |
| Bands | `canvas` | Page header bands, filter panels, table headers, signed-out prompts. Panels people read stay on `background`/`card`. |
| Open | `success`, `success-subtle` | The "Open · closes in …" tag; submitted and won stages |
| Soon | `warning`, `warning-subtle` | Deadlines within two calendar days, the reviewing stage |
| Urgent | `destructive` | Deadlines inside 24 hours, passed deadlines, destructive actions |
| Ready | `info`, `info-subtle` | The ready-to-submit stage |
| Data bars | `chart-2` | Inline count bars in Browse tables |
| Everything else | `foreground`, `muted-foreground`, `border` | Text, metadata, structure |

Deadline tone is computed once in `formatClosingUrgency` and the row tag in
`formatTenderStatusTag` (`src/lib/tenders/presentation.ts`); stage colour once in
`src/components/workspace/stage-presentation.tsx`. Amber starts two calendar
days out so a list sorted by closing date is not all amber. Colour always
accompanies a label. Do not use raw Tailwind palette classes for meaning; add a
token instead.

The app ships a light theme only (no theme switch). `.dark` tokens are kept in
step so a future switch needs no component changes.

## Typography

Inter only (`--font-sans`, also `--font-heading`), with the single-storey `a`
(`cv11`), and Geist Mono for references. Hierarchy comes from size, weight and
tight tracking, not a second face. Utilities live in `globals.css`.

| Role | Classes |
| --- | --- |
| Public page title (Discover, Browse, directories) | `text-display` (about 40px, 700, -0.028em) |
| Record or app title (tender page, workspace, guides) | `text-headline` (about 32px, 700) |
| Section heading, big figures | `text-title` (20px, 650) or `text-headline` for figures |
| Tender title in a row | `text-base font-semibold text-link` |
| Reading copy, lead paragraphs | `text-body` (15px, 1.6) |
| Row metadata | `text-[0.8125rem] text-muted-foreground` with a Tabler icon |
| Labels, timestamps | `text-xs text-muted-foreground` |
| Numbers, dates, references | `tabular-nums`; references in `font-mono` |

## Layout

Containers are `max-w-7xl` for Discover and app surfaces, `max-w-6xl` for
tender detail, `max-w-5xl` for Browse and directories and `max-w-3xl` for
reading pages, with 16px mobile and 24px desktop padding.

Public pages open with a **tinted header band** (`bg-canvas border-b`):
breadcrumbs, a display title, one sentence, then the page's numbers (the
Discover search and pulse line, Browse figures, a directory fact panel). The
content below sits on white.

The app header is a single 48px row: logo, primary navigation, account controls.
Only routes in `HEADERLESS_PREFIXES` (`src/components/public-app-header.tsx`)
opt out.

- **Discover**: hero search with active filters carried along, popular searches
  as chips, a tinted filter panel that applies on change, applied filters as
  removable chips, then rows.
- **Browse**: three `MarketTable`s (province, category, busiest buyers) with
  open counts, an inline bar and closing-in-7-days, under headline figures.
- **Directory pages**: fact panel (open, closing in 7 days, published in 7
  days, buyers or typical days to respond, top categories and buyers as links).
- **Tender page**: reading column (Key dates timeline, Documents, details,
  briefing, conditions, contact) and a sticky right rail with the deadline, one
  status tag and one primary action.

Collections are **rows, not cards**: `TenderResultList` renders one bordered,
divided surface. Each row: status tag, title link, one meta line (buyer link,
province, category, documents, reference), and closing day and time bold in a
fixed right column with the published date beneath.

## Elevation and shape

Borders, tinted bands and quiet surface changes for ordinary content; `shadow-xs`
on the tender action rail. Stronger shadows only on genuine overlays (menus,
dialogs, the consent card, the bulk toolbar). `--radius: 0.625rem`. Status tags
use a 3px coloured leading edge. No gradients or decorative glow.

## Components

shadcn/ui `radix-mira` with Radix primitives (`components.json`). Reuse
`src/components/ui/`; product compositions live in `src/components/`:

- `BrandLogo` / `BrandMark`: the briefcase mark in theme tokens plus wordmark.
- `AuthShell`: the shared sign-in and sign-up layout.
- `TenderResultList` / `TenderListItem`: tender collections.
- `TenderStatusTag`: the one status-and-time tag per tender.
- `MarketTable` / `StatFigures`: Browse tables and big figures.
- `DiscoverSearch`: the hero search.
- `SignedOutPrompt` / `TrackSignedOutNote`: in-context prompts, signed-out only,
  describing what an account already does.
- `Item` (shadcn) for navigational lists such as guides.

Local changes to shadcn files that must survive a preset re-apply:
`Badge` `critical` variant, `Pagination` uses Next `Link` with a pending spinner,
`useIsMobile` uses `useSyncExternalStore`. Re-check these after any
`shadcn apply`.

Buttons: one `default` (primary) action per view ("Track this bid" on a
tender); `outline` for secondary, `ghost` for navigation and toolbars. Icon-only
actions need an accessible name and a tooltip. Sonner confirms mutations only
after they succeed.

## Do and don't

- Do keep every colour on a token and every icon from Tabler.
- Do lead with status and time left, the title, the buyer and the closing date.
- Do say urgency once per item: the status tag, not a tag and a coloured line.
- Do let real counts carry the visual weight (figures, bars, chips with numbers).
- Do link buyers: to their directory page, or Discover filtered by buyer.
- Do preserve keyboard, touch, focus, confirmation and error-recovery behaviour.
- Don't use primary blue for warnings or deadlines.
- Don't show fields the feed does not supply reliably (contract value, supplier).
- Don't use pop-ups, locked teasers or fake features to sell sign-up.
- Don't replace shadcn primitives or introduce another UI framework.
- Don't add decorative motion, gradients or exaggerated shadows.
- Don't remove procurement information to make a view sparse.
