# OpenBids design system

One product, one look. Everything here is built from shadcn/ui with the preset
`b1YnRGtWS` (style `radix-nova`, zinc base, blue theme, Inter, Tabler icons,
medium radius, bold menu accent). The bar is the set of reference screenshots in
`design/reference/`. This file replaces the earlier Preline-based notes.

If a rule here and a component default disagree, the component default wins
unless the rule says why.

## Tokens

- **Colour.** Only theme tokens: `background`, `foreground`, `card`, `muted`,
  `muted-foreground`, `primary`, `secondary`, `accent`, `destructive`, `border`,
  `input`, `ring`, `chart-1..5`, plus the OpenBids status roles `success`,
  `warning`, `info`, `critical-*` and their `-subtle` fills. No Tailwind palette
  classes (`gray-600`, `blue-500`, `white`) in app code. The one exception is the
  quote preview, which draws a printed page and stays white in dark mode.
- **Accent is bold.** `accent` is the primary blue, so it is only for highlighted
  menu and select items. For a neutral hover or an open trigger use `bg-muted`.
- **Radius.** `--radius` 0.45rem, the preset one step tighter: 7px on controls,
  6px on small ones. Cards, tables and dialogs use `rounded-xl` (10px). No `rounded-[..]` one-offs.
- **Surfaces.** A card is `bg-card` with `ring-1 ring-border` and no
  shadow, as the shadcn `Card` draws it. Prefer `<Card>` itself; when a list or
  a section needs the same surface without Card's padding, use exactly
  `rounded-xl bg-card ring-1 ring-border`. No border-plus-shadow cards and
  no cards inside cards: inside a card, separate parts with spacing, `divide-y`
  or a `CardFooter` band.
- **Lines.** `border` and `input` are one step darker than the preset, so cards and
  fields stay visible on ordinary office screens. Change the tokens, not single
  borders.
- **Choices and dates.** No browser-drawn dropdowns or date pickers. Use
  `OptionSelect` for a list of choices, `DateInput` or `DateTimeInput` for dates, and
  `Shortcut` to show a keyboard shortcut. The calendar loads when a date is opened.
- **Canvas.** Every page sits on `background`, a zinc wash, so white cards read
  as objects, as in the references. Admin does the same.

## Type

Inter for everything, Geist Mono only for tender numbers and codes.

| Role | Class |
| --- | --- |
| Page title (h1) | `text-xl md:text-2xl font-semibold tracking-tight` (in `PageHeader`) |
| Card or dialog title (h2, h3, CardTitle, DialogTitle) | `font-heading text-base font-medium` |
| Section title on the page itself (h2) | `section-heading` (16px, 600) |
| Guides, About, Privacy, Terms | `article-heading` (20px, 600) and `article-text` (16px, 28px lines) |
| Body | `text-sm leading-6` |
| Secondary text, descriptions | `text-sm text-muted-foreground` |
| Meta, captions, eyebrows | `text-xs text-muted-foreground` |

Links have two styles. `link-text` is for links in or beside text: underlined,
primary on hover. `link-alone` is for a link that stands by itself: primary,
underlined on hover. Links in lists, cards and navigation follow the list, card
or navigation.

### Wording

- Dates are "28 Dec 2026", and "28 Dec 2026, 12:00 SAST" with a time. Use
  `formatSastDate` and `formatSastDateTime` from `src/lib/sast-date.ts`. Only
  calendar days and "Today", "Tomorrow" or weekday labels differ.
- Amounts are "R 45 000,00" (`formatRands`). Price bands have no cents.
- Failures say "… could not be saved. Try again." Buttons that try again say
  "Retry".
- Deletions ask "Delete this bid?" and the button names the thing: "Delete bid".
- Search fields start with "Search". British spelling, and curly apostrophes.

Very long tender titles are clamped to four lines in the page header; the full
text stays in "About this tender".

## Spacing and layout

- One content edge: `PAGE_CONTAINER` (`mx-auto w-full max-w-7xl px-4 md:px-6`).
  Reading pages keep a narrower text column inside it (`max-w-2xl` to
  `max-w-4xl`); they never centre a narrower container.
- One page header: `PageHeader` (trail, title, description, actions on the
  right from `sm` up). Do not hand-build page titles.
- The space above and below a page's content is `PAGE_MAIN` (24px at
  every width). Page headers have no line under them.
- A side column beside the main content uses `TWO_COLUMNS` (352px wide, 24px
  gap).
- A page that can only say one thing uses `PageMessage`. A page that needs an
  account uses `SignedOutPage`: the page's own title, one line, a primary
  "Sign in" and an outline "Create account".
- Every page ends with `PublicFooter`, except a service conversation, which
  fills the screen.
- Gaps on the 4px scale: `gap-2` inside controls, `gap-3`/`gap-4` inside cards,
  `gap-4` between cards, `gap-6`/`gap-10` between page columns.
- Card padding is the Card's own `--card-spacing` (16px). Do not override it per
  screen.

## Navigation

- **Public, desktop:** top bar with logo, Discover, Services, Guides; Sign in
  (ghost) and Create account (primary) on the right.
- **Public, phone:** logo, Sign in, Create account and a menu button that opens
  a Sheet. Footer link groups collapse into an accordion.
- **Signed in:** the app shell. Desktop has a top bar with the account menu;
  phones get the floating tab bar at the bottom, with the daily sections in the
  sidebar's order (Discover, Bids, Calendar, Quotes). Services and Guides are in
  the account menu there. The bar is as wide as its tabs need, never the whole
  screen. Every screen below a section shows its trail
  (`PageTrail`/`SeoBreadcrumbs`) above the title: the full breadcrumb from `sm`
  up, and on phones a single "← Parent" link in that same spot, so "back" is
  always in one place and never a floating button.
- **Admin:** shadcn `Sidebar` with the inset layout.

## Buttons

- Calls to action are primary (`default` variant). A view, drawer or dialog can
  have more than one. `outline` is for secondary actions such as Cancel, `ghost`
  for toolbar and icon actions, `link` for links in text.
- A button in the page header is `sm`. A leading or trailing icon in a small
  button carries `data-icon`, which sets its side padding to 6px.
- "Retry" is always primary and small, inside a red message (`LoadFailure`).
- Stacked in a phone sheet, the primary button is on top.
- Destructive actions use `destructive` and always confirm in a dialog.
- Control heights are tokens in `globals.css`: `--control-lg` 34px, `--control`
  30px, `--control-sm` 26px, `--control-xs` 22px. Buttons, fields, dropdowns,
  tabs, status labels and their loading placeholders use `h-(--control)` and so
  on, never a fixed `h-8`. To make the app tighter or looser, change them there.
- Status labels are 22px with 12px text, as a button or as plain text.
- Sizes: `default` for page and form actions, `sm` inside cards, filters and
  toolbars, `icon`/`icon-sm` for icon-only buttons with an `aria-label`.
- Tabler icons only, sized by the component (`size-4` in buttons, `size-3.5`
  in small text).
- Touch: on coarse pointers every `Button` carries an invisible hit area
  (4px at the sides, 8px above and below), so small buttons tap like 40px
  ones without making the desktop layout heavier.
- Sign-in, sign-up, password reset and admin sign-in share `AuthShell` /
  `AUTH_CONTROLS`: standard controls, with full-width buttons.

## Forms

- `Field`, `FieldLabel`, `FieldDescription`, `FieldError` around shadcn inputs.
  Optional fields say "(optional)"; required ones are not starred.
- Labels are 14px on a 14px line, 6px above their field; helper text is 12px.
  Fields are 16px apart. `Field` and `FieldGroup` set all of this.
- Validate on submit, show the message under the field, keep what was typed.
- The submit button shows a spinner and is disabled while pending, so a double
  click sends once.
- Phone and email inputs use the right `type`/`inputMode`.

## Lists and tables

- Tender lists are `Item`-style rows in one card with `divide-y`, never a wide
  table on phones.
- A tender row shows where the team's bid stands (dot and name) at the end of its
  first line. It is no taller than that line, so rows don't move when it loads.
- Data tables (admin, quote lines) use shadcn `Table`; below `md` they either
  become stacked rows or scroll inside their own card, never the page.
- Lists people work in (bids, to-dos, quotes) are built from one set of parts in
  `table-view.tsx`, after shadcn's data table, so they look and behave the same:
  - `TableToolbar` with `TableSearch`, then `FilterButton` and `ViewMenu`.
  - `ListTable` with `ListRow`: a card, with stacked rows on phones and
    columns from `md`. A click on a row opens it; its controls don't.
  - `SelectAllHead`, `SelectCell` and `useRowSelection` to tick rows, and the
    `SelectionBar` with `BarButton`s for what can be done to them. A ticked row is
    shaded. Phones tick every row from the bar. Escape clears.
  - `RowMenuButton` for the row's own actions, `ListFooter` for the count, Refresh
    and pages, `WorkspaceRowsSkeleton` while loading.
  - Selection covers the rows on screen. A new search, filter or page starts it over;
    a refresh keeps it.
- Cells are edited in place where one value can change on its own. A new column goes
  in the View menu, so people can hide it.
- A status has a colour from `STATUS_COLORS`, never a raw one, and always its name.
- A change to many rows says how many, and offers Undo when it can be put back.

## Overlays

- `Dialog` for short decisions on desktop; it turns into a bottom sheet below
  640px (`phoneSheet`, on by default).
- `Drawer` (vaul) for phone-first panels such as the bid panel.
- `Sheet` for side navigation and filters.
- `DocumentPreview` to open any file: a tender's documents and the files on a bid.
- Every bottom sheet has 10px top corners and the 100 x 4px handle, which closes
  it when pulled down.
- Menu items are 28px, 40px on touch. `DropdownMenu` for overflow actions; `Popover` for small pickers. A popover with
  a scrolling list needs `modal`, or the list can't be scrolled inside a dialog.
- Phone sheets and drawers sit above the keyboard through `KeyboardInset`; don't
  add per-field scrolling or turn on vaul's `repositionInputs`. Put the fields in
  one `min-h-0 overflow-y-auto` div (a `fieldset` does not scroll).
- To focus a field as a dialog opens, use `ref={focusOnOpen}`, not `autoFocus`.

## Feedback and states

- **Site notice.** One line above the header for everyone (`NoticeBar`), set in
  admin under Notice. Outage uses the `warning` fill, Update `info`, Special a
  `primary` tint. It scrolls away with the page and can be closed.
- Loading: `Skeleton` shaped like the content, never a blank screen. Route
  segments have `loading.tsx`.
- Empty: `ListEmpty` for a whole list or page (left-aligned title, one line and
  the next step as a small button, no card) and `SectionEmpty` for a section
  inside a card or dialog (one 14px grey line).
- Errors: plain-language message with a retry or a way back; never a raw error.
  Not-found pages offer search and the main destinations. A list, card or page
  that could not load uses `LoadFailure`.
- Wrong or missing answers in a form: red label, red border and a 14px
  `FieldError` under the field, never the browser's pop-up and never a disabled
  button. `useFieldErrors` does this for the browser's own rules.
- Success: a Sonner toast (bottom right on desktop, top centre on phones).
- Failed saves: an action that takes effect at once shows an error toast. A form
  or confirmation with its own button shows a 14px `FieldError` beside it. The
  quote editor, which saves by itself, says "Not saved" with Retry.

## Dark mode

Both themes come from the preset. Use tokens only and dark mode follows.
