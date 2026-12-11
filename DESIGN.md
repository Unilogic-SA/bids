---
name: OpenBids
description: Restrained South African procurement productivity interface
preset: b1Zzra9z6
colors:
  background: "oklch(1 0 0)"
  foreground: "oklch(0.145 0 0)"
  primary: "oklch(0.488 0.243 264.376)"
  primary-foreground: "oklch(0.97 0.014 254.604)"
  chart-1: "oklch(0.809 0.105 251.813)"
  secondary: "oklch(0.967 0.001 286.375)"
  secondary-foreground: "oklch(0.21 0.006 285.885)"
  muted: "oklch(0.97 0 0)"
  muted-foreground: "oklch(0.556 0 0)"
  border: "oklch(0.922 0 0)"
  input: "oklch(0.922 0 0)"
  ring: "oklch(0.708 0 0)"
  destructive: "oklch(0.577 0.245 27.325)"
  warning: "oklch(0.555 0.135 58)"
  warning-subtle: "oklch(0.97 0.035 85)"
  success: "oklch(0.52 0.12 158)"
  success-subtle: "oklch(0.97 0.03 160)"
  info: "oklch(0.52 0.09 200)"
  info-subtle: "oklch(0.97 0.022 205)"
  card: "oklch(1 0 0)"
  popover: "oklch(1 0 0)"
  dark-background: "oklch(0.145 0 0)"
  dark-foreground: "oklch(0.985 0 0)"
  dark-primary: "oklch(0.424 0.199 265.638)"
  dark-primary-foreground: "oklch(0.97 0.014 254.604)"
  dark-muted-foreground: "oklch(0.708 0 0)"
  dark-border: "oklch(1 0 0 / 10%)"
  dark-destructive: "oklch(0.704 0.191 22.216)"
typography:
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
    mobileHeight: 2.25rem
  input:
    rounded: "{rounded.md}"
    height: 1.75rem
    mobileHeight: 2.25rem
---

# Design System: OpenBids

## Overview

OpenBids is a compact, professional procurement interface. The owner-selected
shadcn preset **`b1Zzra9z6`** is the source of truth for the visual system:
style **Mira** (dense, compact controls), neutral base, **blue** theme and chart
colours, **Inter** for body and headings, **medium** radius, Tabler icons and
subtle menu accents. Inspect it with `npx shadcn@latest preset decode b1Zzra9z6`.

Maturity comes from hierarchy, alignment and dependable feedback rather than
decoration. Restraint and precision in the spirit of Linear, Vercel and Notion,
without copying them.

## Colors

Normative source: `src/app/globals.css`. Edit tokens there, never in components.

| Role | Token | Use |
| --- | --- | --- |
| Brand and action | `primary` | Primary buttons, the logo mark, the preparing stage. Never urgency. |
| Urgent | `destructive` | Deadlines inside 24 hours, passed deadlines, destructive actions |
| Soon | `warning`, `warning-subtle` | Deadlines up to five days away, the reviewing stage |
| Ready | `info`, `info-subtle` | The ready-to-submit stage |
| Done | `success`, `success-subtle` | Submitted and won |
| Everything else | `foreground`, `muted-foreground`, `border` | Text, metadata, structure, links |

Deadline tone is computed once in `formatClosingUrgency` (`src/lib/tenders/presentation.ts`)
and stage colour once in `src/components/workspace/stage-presentation.tsx`. Colour
always accompanies a label. Do not use raw Tailwind palette classes
(`amber-500`, `sky-50`, …) for meaning; add a token instead.

## Typography

Inter (`--font-sans`, also mapped to `--font-heading`) and Geist Mono, both
self-hosted in `src/app/fonts`. Mira sets control text at 12px; page body copy
stays 14px.

| Role | Classes |
| --- | --- |
| Page title | `text-2xl md:text-3xl font-semibold tracking-tight` |
| Section heading | `text-sm font-semibold` or `text-base font-semibold` |
| List item title | `text-sm font-medium leading-snug` |
| Body | `text-sm leading-6` |
| Metadata | `text-xs text-muted-foreground` |
| Numbers, dates, references | `tabular-nums`; references in `font-mono` |

Headings balance their lines (`text-wrap: balance` in the base layer). Use
weight and position before colour to create hierarchy.

## Layout

Containers are `max-w-7xl` for app surfaces, `max-w-6xl` for tender detail,
`max-w-5xl` for browse and `max-w-3xl` for reading pages, with 16px mobile and
24px desktop padding. Page headers sit in their own band (`border-b`, 24–32px
vertical padding) with a title, one sentence and at most one secondary action.

The header is a single 48px row: logo, primary navigation, account controls.
Pages get it by default; only routes in `HEADERLESS_PREFIXES`
(`src/components/public-app-header.tsx`) opt out.

Navigation has two jobs and one component each. The header (signed out) and
sidebar (signed in) mark the current main section: near-black text over a
primary underline directly under the label in the header, sliding between sections, a `sidebar-primary` tinted pill in the sidebar.
Every page below a main section starts with `PageTrail`
(`src/components/navigation/page-trail.tsx`): a back control that returns to
the page the visitor actually came from (filters, page and scroll intact),
or to the parent after a direct visit, followed by the breadcrumb from `sm` up.
Main-section pages (Discover, Guides, Bids, Quotes) have no trail. Use
`SeoBreadcrumbs` for indexable public pages; it adds the schema.org markup.

Collections are **rows, not cards**: `TenderResultList` renders one bordered,
divided surface with a fixed deadline column at `sm` and above. Use cards only
for things acted on as a unit.

## Elevation and shape

Borders and quiet surface changes for ordinary content. Shadows only on genuine
overlays (menus, dialogs, the consent card, the bulk toolbar). `--radius:
0.625rem`; derived radii come from the preset. No gradients or decorative glow.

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

Buttons follow Sign-in and Sign-up, the reference screens:

- **Every action is blue.** Any button that does something (save, create,
  add, request, record, retry, open the next step) is a solid `default`
  Button in `primary`, the same blue as Sign-in. Several on one view is fine.
- `outline` only for Cancel, Close, Back and Reset (clear filters).
- `ghost` for icon toolbars, row menus and navigation.
- `destructive` (red) only for delete. Archiving, recording a submission and
  other reversible steps are never red, even inside a red alert: give the
  button its own variant so it does not inherit the alert's text colour.
- **One height.** Buttons, inputs, selects and toggles are 28px (`h-7`) from
  768px up and 36px under 768px. The `Button`, `Input`, `InputGroup`,
  `SelectTrigger` and `Toggle` variants carry both (`max-md:h-9`), so do not
  add `h-*` or `size-*` overrides; `sm` and `lg` differ only in padding.
  A full-row button (a list row rendered as a button) sets `h-auto
  max-md:h-auto`.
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
- Don't use a light primary fill (`bg-primary/10`) as decoration. Strong
  `primary` is for solid buttons, borders that mark focus or selection, and
  the current place in navigation (the sidebar's active pill may keep its tint).
- Don't replace shadcn primitives or introduce another UI framework.
- Don't add decorative motion, gradients or exaggerated shadows.
- Don't remove procurement information to make a view sparse.
