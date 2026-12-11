---
name: OpenBids
description: Restrained South African procurement productivity interface
preset: b1Zzra9z6
reference: Preline UI 5 free components (values and patterns only)
colors:
  background: "gray-50 (signed-in shell), white (public pages)"
  foreground: "gray-800"
  card: "white"
  popover: "white"
  primary: "blue-600"
  primary-hover: "blue-700"
  primary-foreground: "white"
  secondary: "gray-100"
  secondary-foreground: "gray-800"
  muted: "gray-100"
  muted-foreground: "gray-500"
  accent: "gray-100"
  border: "gray-200"
  input: "gray-200"
  ring: "blue-600 (focus rings apply their own opacity, such as ring-ring/30)"
  destructive: "red-600"
  warning: "oklch(0.555 0.135 58)"
  warning-subtle: "oklch(0.97 0.035 85)"
  success: "oklch(0.52 0.12 158)"
  success-subtle: "oklch(0.97 0.03 160)"
  info: "oklch(0.52 0.09 200)"
  info-subtle: "oklch(0.97 0.022 205)"
  sidebar: "white"
  sidebar-accent: "gray-100"
  dark-background: "neutral-900"
  dark-card: "neutral-800"
  dark-border: "neutral-700"
  dark-foreground: "neutral-200"
  dark-muted-foreground: "neutral-400"
  dark-primary: "blue-600"
  dark-primary-hover: "blue-700"
typography:
  heading:
    fontFamily: Inter
  body:
    fontFamily: Inter
  mono:
    fontFamily: Geist Mono
rounded:
  control: 0.5rem
  surface: 0.75rem
shadow:
  lift: shadow-2xs
  overlay: shadow-md
  modal: shadow-xl
components:
  button:
    rounded: "{rounded.control}"
    height: 2.25rem
    mobileHeight: 2.5rem
    text: 0.875rem
  input:
    rounded: "{rounded.control}"
    height: 2.25rem
    mobileHeight: 2.5rem
    text: 0.875rem
---

# Design System: OpenBids

## Overview

OpenBids is a calm, professional procurement interface. shadcn/ui on Radix is
the only component layer (preset **`b1Zzra9z6`**: Inter, Tabler icons). The
visual values follow Preline UI's free components: one readable scale (14px
text on every control, 36px controls), two radii, gray for structure and blue
only for the action. We copy values and patterns into our own shadcn files,
never Preline's markup, classes or JavaScript, and nothing from its Pro or
gated blocks and templates.

Maturity comes from hierarchy, alignment and dependable feedback rather than
decoration. Restraint and precision in the spirit of Linear, Vercel and Notion,
without copying them.

Visual patterns adapted from [Preline UI](https://github.com/htmlstreamofficial/preline) (preline.co, MIT licence).

## Colors

Normative source: `src/app/globals.css`. Edit tokens there, never in components.
Tokens point at Tailwind's own palette variables (`--color-gray-*`,
`--color-blue-*`), so no colour value is typed twice.

**Gray does the work, blue does the action.** Text is gray-800, secondary text
gray-500, borders gray-200. Blue-600 appears on solid buttons, links, focus and
the active tab bar, and almost nowhere else.

| Role | Token | Use |
| --- | --- | --- |
| Page | `background` | gray-50 wash inside the signed-in shell (`html[data-shell=app]`), white on public pages. Only for the page itself and bars that sit on it |
| Surface | `card`, `popover` | White cards, tables, inputs, menus, dialogs. Any surface that must stay white uses `bg-card`, never `bg-background` |
| Brand and action | `primary`, `primary-hover` | Solid buttons, links, focus, the active tab bar, checked states, the logo mark. Never urgency |
| Structure | `foreground`, `muted-foreground`, `border`, `muted`, `accent` | Text, metadata, borders, hover rows, the sidebar's active item |
| Urgent | `destructive` | Deadlines inside 24 hours, passed deadlines, delete |
| Soon | `warning`, `warning-subtle` | Deadlines up to five days away, the reviewing stage |
| Ready | `info`, `info-subtle` | The ready-to-submit stage |
| Done | `success`, `success-subtle` | Submitted and won |

Dark mode follows Preline's dark defaults: page neutral-900, cards neutral-800,
borders neutral-700, text neutral-200, muted text neutral-400, primary blue-600 so white button labels keep 4.5:1 contrast.

Deadline tone is computed once in `formatClosingUrgency` (`src/lib/tenders/presentation.ts`)
and stage colour once in `src/components/workspace/stage-presentation.tsx`. Colour
always accompanies a label. Do not use raw Tailwind palette classes
(`amber-500`, `sky-50`, …) for meaning in components; add a token instead.

## Typography

Inter (`--font-sans`, also mapped to `--font-heading`) and Geist Mono, both
self-hosted in `src/app/fonts`. **No control text below 14px.**

| Role | Classes |
| --- | --- |
| Page title | `text-xl md:text-2xl font-semibold text-foreground` |
| Section or card title | `text-base font-semibold` |
| Body, controls, table cells | `text-sm` (controls `font-medium`) |
| Labels | `text-sm font-medium` |
| Metadata, helper text | `text-sm text-muted-foreground` |
| Table headers, counters, timestamps | `text-xs` (table headers `font-medium uppercase text-muted-foreground`) |
| Numbers, dates, references | `tabular-nums`; references in `font-mono` |

Headings balance their lines (`text-wrap: balance` in the base layer). Use
weight and position before colour to create hierarchy.

## Layout

Containers are `max-w-7xl` for app surfaces, `max-w-6xl` for tender detail,
`max-w-5xl` for browse and `max-w-3xl` for reading pages, with 16px mobile and
24px desktop padding. Page headers sit straight on the page (no band or
border): a 20px title on phones and 24px from `md`, one sentence and at most one
secondary action.

Signed-in pages use the app frame: a white sidebar with a right border, a 56px
white top bar with a bottom border (the logo shows in it on phones, where the
sidebar is a sheet), and the gray-50 page below. Signed-out pages use the public
header: a single 56px white row with logo, primary navigation and account
controls. Pages get a header by default; only routes in `HEADERLESS_PREFIXES`
(`src/components/public-app-header.tsx`) opt out.

Navigation has two jobs and one component each. The header (signed out) and
sidebar (signed in) mark the current main section: near-black text over a
primary underline directly under the label in the header, and a gray
`sidebar-accent` fill with medium text in the sidebar.
Every page below a main section starts with `PageTrail`
(`src/components/navigation/page-trail.tsx`): a back control that returns to
the page the visitor actually came from (filters, page and scroll intact),
or to the parent after a direct visit, followed by the breadcrumb from `sm` up.
Main-section pages (Discover, Guides, Bids, Quotes) have no trail. Use
`SeoBreadcrumbs` for indexable public pages; it adds the schema.org markup.

Collections are **rows inside one card**, not one card per row:
`TenderResultList` renders one bordered, divided surface with a fixed deadline
column at `sm` and above. Use separate cards only for things acted on as a unit.

## Elevation and shape

| Token | Value | Used on |
| --- | --- | --- |
| `rounded-lg` (`--radius`) | 8px | Buttons, inputs, selects, menu items, nav items, badges with corners |
| `rounded-xl` (`--radius-xl`) | 12px | Cards, tables, dialogs, sheets, popovers |
| `rounded-full` | | Status badges, avatars, counters |

| Level | Class | Used on |
| --- | --- | --- |
| Lift | `shadow-2xs` | Cards, tables, white buttons, the active item of a segmented control |
| Overlay | `shadow-md` | Dropdown menus, popovers, the bulk toolbar |
| Modal | `shadow-xl` | Dialogs, sheets |

No other shadows. Cards and tables are `rounded-xl border bg-card shadow-2xs`.
No gradients or decorative glow.

## Density

| Element | Desktop (md and up) | Phone |
| --- | --- | --- |
| Button, input, select, toggle | 36px (`h-9 px-3`) | 40px (`h-10`) |
| Large button (auth, empty-state action) | 40px (`h-10 px-4`) | 44px |
| Icon button | 36px square | 40px square |
| Card padding | 20px (`p-5`); header and footer rows `px-5 py-3` | 16px |
| Table cells | `px-4 py-3`; header `px-4 py-2.5` | stacked rows, `p-4` |
| Page padding | 32px sides, 24px top | 16px |
| Gap between cards | 24px | 16px |
| Sidebar width | 256px | sheet |
| Top bar height | 56px | 56px |

## Components

shadcn/ui `radix-mira` with Radix primitives (`components.json`). Reuse
`src/components/ui/`; product compositions live in `src/components/`:

- `BrandLogo` / `BrandMark`: the briefcase mark in theme tokens plus wordmark.
- `AuthShell`: the shared sign-in and sign-up layout.
- `TenderResultList` / `TenderListItem`: tender collections.
- `Item` (shadcn) for navigational lists such as browse and guides.

Local changes to shadcn files that must survive a preset re-apply:
`Badge` `critical` variant, `Pagination` uses Next `Link` with a pending spinner,
`useIsMobile` uses `useSyncExternalStore`. Re-check these after any
`shadcn apply`.

Buttons:

- **One solid blue action per area.** Each page, card, dialog or toolbar has
  at most one solid `default` Button (`bg-primary hover:bg-primary-hover`):
  its main action. Every other action is a white `outline` Button
  (`bg-card border shadow-2xs`), the everyday secondary action.
- `secondary` (soft gray) for low-emphasis actions inside a busy surface.
- `ghost` for icon toolbars, row menus and navigation.
- `destructive` (solid red) only for the confirm step of a delete. Archiving,
  recording a submission and other reversible steps are never red.
- **One scale.** Buttons, inputs, selects and toggles are 36px with 14px text
  from 768px up and 40px under 768px. `sm` is 32px, `lg` 40px, `icon` 36px
  square; each is one step bigger under 768px. The variants carry the heights,
  so do not add `h-*` or `size-*` overrides. A full-row button (a list row
  rendered as a button) sets `h-auto max-md:h-auto`.
- Use `Button` (or `buttonVariants`) for every button; no plain `<button>`
  with its own styles.

Icon-only actions need an accessible name and a tooltip. Sonner confirms
mutations only after they succeed.

## Do and don't

- Do keep every colour on a token and every icon from Tabler.
- Do lead with tender title, closing time and preparation progress.
- Do say urgency once per item: one coloured line or date, not a badge and a line.
- Do preserve keyboard, touch, focus, confirmation and error-recovery behaviour.
- Don't use primary blue for warnings or deadlines.
- Don't use a light primary fill (`bg-primary/10`) as decoration on panels or
  cards. Soft blue is allowed on badges for neutral statuses only. The
  sidebar's active item is a gray fill (`bg-sidebar-accent`), not a tint.
- Don't replace shadcn primitives or introduce another UI framework.
- Don't add decorative motion, gradients or exaggerated shadows.
- Don't remove procurement information to make a view sparse.
