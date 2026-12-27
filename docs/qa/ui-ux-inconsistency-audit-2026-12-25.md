# OpenBids UI/UX inconsistency audit

Site: https://www.openbid.co.za (signed-in test account, workspace owner). Audited 25 December 2026.

### How to read this file

- Each item is one inconsistency: the app not matching itself, or something visibly misaligned or broken. There are no feature ideas or redesigns here.
- Fix items in any order. Tick the box when done. Every item can be read on its own.
- **Expected** comes from the baseline table or from the matching element named in **Reference**. Where the app has no majority value, it says "no clear standard" and lists the values in use, so someone has to pick one first.
- **Severity:** High = looks broken or confuses people. Medium = noticeable. Low = subtle.
- **Confidence:** measured = read from the browser with computed styles and element positions.
- An item with several pages has one shared cause and should be fixed once.

### How it was measured

- Widths: 1440 x 900 with a mouse, 768px and 390px wide with touch emulation (`pointer: coarse`), because the app has separate touch styles.
- Positions (x, y) are CSS pixels from the top left of the viewport with the page scrolled to the top. At 1440px the sidebar is expanded unless the item says otherwise.
- Colours are converted from the browser's computed values to hex.
- Signed in unless the item says signed out. Signed-out pages were opened in a separate cookie-free frame, so the account stayed signed in.
- Light theme unless the item says dark mode. Both themes were checked.
- `data-slot` selectors refer to the attributes already in the page markup.
- Text quoted from bids, tenders and quotes is from the test account on 25 December 2026 and will change. Use the pattern, not the exact record.

## 1. Summary

**Total items: 207**

| Severity | Items |
|---|---|
| High | 5 |
| Medium | 49 |
| Low | 153 |

| Category | High | Medium | Low | Total |
|---|---|---|---|---|
| Alignment | 0 | 2 | 19 | 21 |
| Size | 1 | 4 | 11 | 16 |
| Spacing | 0 | 3 | 18 | 21 |
| Typography | 0 | 6 | 31 | 37 |
| Colour | 1 | 2 | 8 | 11 |
| Shape and depth | 0 | 1 | 4 | 5 |
| Icons | 0 | 2 | 7 | 9 |
| Components | 2 | 11 | 7 | 20 |
| States | 0 | 6 | 4 | 10 |
| Behaviour | 0 | 2 | 3 | 5 |
| Text | 1 | 9 | 40 | 50 |
| Responsive | 0 | 1 | 1 | 2 |

## 2. Baseline table

These are the most common values in the app. "All pages" means every page in the coverage list that has the component. Colours are light / dark where both were read.

| Component | Property | Standard value | Where seen |
|---|---|---|---|
| Page background | Colour | #fafafa / #09090b | All signed-in pages except sign-in pages |
| Page | Side margin | 24px at 1440px and 768px; 16px at 390px | All pages except sign-in pages |
| Main content | Top padding | 32px at 1440px and 768px; 24px at 390px | /tenders, buyers A to Z, About, Privacy, Terms, guides |
| Main content | Bottom padding | 32px at 1440px | /tenders, buyer pages, buyers A to Z, About, Privacy, Terms |
| Text | Main colour | #09090b | All pages |
| Text | Secondary colour | #71717b | All pages |
| Body text | Size / weight / line | 14px / 400 / 20px | All pages |
| Small text | Size / weight / line | 12px / 400 / 16px, #71717b | Lists, helper text, metadata |
| Page title (`h1`) | Size / weight / line / letter spacing | 24px / 600 / 32px / -0.6px; at 390px 20px / 600 / 28px / -0.5px | All pages with a visible title |
| Page title | Vertical position | y=88 without breadcrumb, y=136 with breadcrumb; at 390px y=80, or y=128 with a back link | Workspace pages, public pages |
| Page description | Type | 14px / 400 / 24px, #71717b, 8px below the title, max width 672px | Public pages, guides |
| Breadcrumb | Type and position | 14px, #71717b, y=94, 14px chevron separators | Public pages, quote editor |
| Back link (mobile) | Position | y=80 | Public pages at 390px |
| Header | Height | 56px, solid #ffffff | All signed-in pages |
| Sidebar | Width | 256px expanded | All signed-in pages |
| Sidebar item | Radius | 8px | All signed-in pages |
| Bottom bar (mobile) | Height and labels | 56px, 11px / 500 | All signed-in pages at 390px |
| Card | Background, radius, outline | #ffffff / #18181b, 12px, 1px #d8d8dd | Tender detail, quote editor, Settings, /tenders |
| Card | Padding | 16px | Tender detail, quote editor, Settings |
| Card title | Size / weight / line | 16px / 500 / 24px | Tender detail, quote editor, /tenders |
| Inner box | Radius | 10px | Settings, quote editor |
| Gap between cards | Vertical | 16px | Settings (Profile, General, Team), quote editor |
| List row | Title | 14px / 500 | Discover, Bids, Quotes, collections |
| List row | Padding | 14px 16px | Discover, collections |
| List row | Hover | Background #f3f3f5 at 50%, underlined title | Discover, collections, guides |
| Table cell date | Colour | #09090b | Bids |
| Default button | Height, type, radius, side padding | 32px, 14px / 500, 10px, 10px | Dialogs, drawers, public pages |
| Small button | Height, type, radius, side padding | 28px, 12.8px / 500, 8px, 10px (6px on the icon side) | Page headers, toolbars, card headers |
| Primary button | Colours | Background #1447e6, text #eff6ff; dark background #193cb8 | All pages |
| Outline button | Colours | Background #fafafa, 1px border #d8d8dd | All pages |
| Icon button | Size | 32 x 32px (28 x 28px small) | Header, tables, dialogs |
| Button order | Dialog footer | Secondary left, primary right at 1440px and 768px | Dialogs |
| Input, select, date field | Height, radius, border, text | 32px, 10px, 1px #cacad0, 14px (16px on touch) | Filters, dialogs, Settings, quote editor |
| Field label | Type and gap | 14px / 500 / 14px line, 6px above the field | Settings, quote editor |
| Helper text | Type | 12px / 400 / 16px, #71717b | Settings, dialogs |
| Gap between fields | Vertical | 16px | Settings, quote editor, dialogs |
| Checkbox | Size, radius | 16 x 16px, 4px | Bids, quote editor, dialogs |
| Badge | Height, type, colour | 20px, 12px / 500, #f4f4f5 | Discover, tender detail |
| Status label | Height, type | 28px, 12.8px / 500, 8px radius, tinted background | Bids, Quotes |
| Menu | Radius, item radius | 10px, 8px | All menus |
| Dialog | Radius, footer padding | 12px, 16px | All dialogs |
| Dialog title | Size / weight / line | 16px / 500 / 16px | All dialogs except the bid dialog |
| Dialog description | Size / line | 14px / 20px, #71717b | All dialogs |
| Dialog close button | Size and position | 28 x 28px, 8px from the top and right edges, #09090b | All dialogs except Settings |
| Bottom sheet (mobile) | Radius and handle | 12px top corners, 100 x 4px handle | Filters, Sort, Notifications, bid drawer |
| Toast | Position, width, radius | Bottom right, 356px, 12px | Bids, Quotes, tender detail |
| Icon | Size, stroke | 16px, stroke width 2 (14px in small buttons) | All pages |
| Danger, warning, success, info | Colours | #e7000b, #ac5b00, #067d4d, #00787d | Status labels, deadlines, badges |
| Error state | Field | Red label, red border, 14px red message under the field | New to-do, request form |
| Focus | Ring | 3px at 50% opacity | Buttons, fields, cards |
| Disabled | Opacity | 50% | Buttons, menu items, locked fields |
| Section heading on the page background | Type | No clear standard | See the App-wide item on section headings |
| Link in text | Style and hover | No clear standard | See the App-wide items on links |
| Long-form text | Size / line | No clear standard (16px / 28px, 14px / 28px, 14px / 24px) | Guides, About, Privacy, Terms, Services |
| Date format | Text | No clear standard | See the App-wide item on dates |

## 3. App-wide issues

- [x] **UI-001 | High | Text | "Browse tenders" opens two different pages, and the main tender list has seven names**
  - **Page:** /workspace, /tenders, /about, guides, 404 pages, sidebar, mobile bottom bar
  - **Element:** links and buttons to the tender list (`a[href="/"]`) and to the browse page (`a[href="/tenders"]`)
  - **Viewport/state:** all widths
  - **Found:** links to / are labelled "Discover tenders" (sidebar), "Discover" (mobile bar, breadcrumbs), "Browse tenders" (/workspace and 404 buttons), "Search all tenders" (/tenders), "Open tenders" (404 list), "Back to open tenders" (tender 404), "Browse open tenders" (invalid tender link). "Browse tenders" also labels /tenders in breadcrumbs, in guides and in that page's own title
  - **Expected:** one name for / ("Discover tenders", as in the sidebar) and "Browse tenders" used only for /tenders
  - **Reference:** Bids, Calendar and Quotes each use one label in every navigation
  - **Confidence:** measured
  - **Status:** fixed, [#353](https://github.com/Unilogic-SA/bids/pull/353). Every link to `/` now says "Discover tenders" and every link to `/tenders` says "Browse tenders", including breadcrumbs, Back labels, 404 pages, the error page and the invitation page. The phone tab bar still shows the short "Discover", because the full name does not fit a quarter of a 360px screen; its accessible name is "Discover tenders".

- [x] **UI-002 | Medium | Icons | Search field shows its icon on the left in the header but on the right in page filters**
  - **Page:** header search on every page except /, and the Search field on / and the collection pages
  - **Element:** magnifier icon in the header search (`header form[role=search] svg`) and in the filter Search field (`button[aria-label="Search tenders"]`)
  - **Viewport/state:** 1440px, default
  - **Found:** header search: plain icon at the left edge. Filter search: icon button at the right edge
  - **Expected:** no clear standard; the same search should place its icon on the same side
  - **Reference:** both fields search tenders and lead to the results on /
  - **Confidence:** measured
  - **Status:** fixed, [#358](https://github.com/Unilogic-SA/bids/pull/358). The filter search shows its icon on the left, like the header, Bids and Quotes. It still submits when clicked.

- [x] **UI-003 | Medium | Text | Dates and times are written in at least five formats**
  - **Page:** /, /tenders/[id], Notifications panel, and every place that lists closing dates
  - **Element:** closing, published and deadline dates
  - **Viewport/state:** all widths
  - **Found:** "Fri, 25 Dec, 11:00" (list), "Closes 04 Feb 2027" (list, later dates), "28 Dec 2026, 12:00 SAST" (tender header), "Monday 28 December 2026 at 12:00" (About this tender), "24 Nov 2026" (Published)
  - **Expected:** no clear standard; one format per purpose (date only, date with time)
  - **Reference:** compare the closing date of /tenders/ocds-9t57fa-179563 in the list, in the header and in "About this tender"
  - **Confidence:** measured
  - **Status:** fixed, [#355](https://github.com/Unilogic-SA/bids/pull/355). One format through `formatSastDate` and `formatSastDateTime`: "28 Dec 2026" and "28 Dec 2026, 12:00 SAST" in lists, tender pages, bids, notifications, quotes, services and emails.

- [x] **UI-004 | Medium | Components | Workspace lists lose their card shape on mobile**
  - **Page:** /workspace and /workspace/quotes
  - **Element:** list container around the rows
  - **Viewport/state:** 390px, default
  - **Found:** square corners, border only on top and bottom, rows with 4px side padding
  - **Expected:** 12px radius with a full 1px outline, rows with 16px side padding
  - **Reference:** the results list on / at 390px, and these same lists at 1440px (12px radius)
  - **Confidence:** measured
  - **Status:** fixed, [#358](https://github.com/Unilogic-SA/bids/pull/358). Lists are one outlined card at every width (12px corners when merged in [#354](https://github.com/Unilogic-SA/bids/pull/354), 10px after the compact pass), with 16px side padding on phones.

- [x] **UI-005 | Medium | Size | Menu items have three heights**
  - **Page:** /workspace (Filter, View, status and row menus), header menus, assign picker
  - **Element:** menu items (`[data-slot=dropdown-menu-item]` and the picker buttons)
  - **Viewport/state:** 1440px, menus open
  - **Found:** 28px in the Bids page menus, 32px in the Account and workspace menus, 32px with a 10px radius in the assign picker
  - **Expected:** no clear standard between 28px and 32px; radius 8px is the majority
  - **Reference:** "Manage team" (32px) compared with "Open bid" and "All statuses" (28px)
  - **Confidence:** measured
  - **Status:** fixed, [#354](https://github.com/Unilogic-SA/bids/pull/354). Menu items, picker rows and status menus are 28px with an 8px radius. On touch screens they are 40px, as they already were on Bids, so they stay easy to tap.

- [x] **UI-006 | Medium | Components | Bottom sheets on mobile come in two styles**
  - **Page:** / (Filters, Sort), Notifications, bid drawer, compared with /workspace/calendar > New to-do, Account menu > Give us feedback, and the "Save this tender" dialog shown to signed-out visitors
  - **Element:** sheets that slide up from the bottom
  - **Viewport/state:** 390px, open
  - **Found:** New to-do, Give us feedback and Save this tender: 18px top radius and no drag handle
  - **Expected:** 12px top radius with a 100 x 4px drag handle
  - **Reference:** Filters, Sort by, Notifications and bid drawers
  - **Confidence:** measured
  - **Status:** fixed, [#354](https://github.com/Unilogic-SA/bids/pull/354). Every bottom sheet has a 12px top radius and the 100 x 4px handle, which closes the sheet when pulled down.

- [x] **UI-007 | Medium | Behaviour | Main and secondary buttons swap order between mobile sheets**
  - **Page:** / (Filters and Sort drawers) compared with /workspace/calendar > New to-do
  - **Element:** stacked buttons at the bottom of the sheet
  - **Viewport/state:** 390px, open
  - **Found:** Filters and Sort: "Reset" on top, blue "Apply" below. New to-do: blue "Add to-do" on top, "Cancel" below
  - **Expected:** no clear standard; the blue button should hold the same position in both
  - **Reference:** compare the two sheets listed
  - **Confidence:** measured
  - **Status:** fixed, [#354](https://github.com/Unilogic-SA/bids/pull/354). Apply is on top and Reset below in the Filters and Sort drawers.

- [x] **UI-008 | Medium | Spacing | Form labels use three different spacings**
  - **Page:** / filter card, /workspace/calendar > New to-do, Settings dialog, /workspace > Record submission
  - **Element:** field labels above inputs
  - **Viewport/state:** 1440px
  - **Found:** filter card and New to-do: 19.3px line + 8px gap. Settings: 14px line + 6px gap. Record submission: 14px line + 12px gap
  - **Expected:** no clear standard; one label pattern for all forms
  - **Reference:** all labels are 14px, weight 500, above identical 32px inputs
  - **Confidence:** measured
  - **Status:** fixed, [#354](https://github.com/Unilogic-SA/bids/pull/354). 14px label line and 6px gap, set in the shared `Field`; hand-built label and field pairs follow it.

- [x] **UI-009 | Medium | Components | Setup prompts have three different layouts**
  - **Page:** /workspace, /workspace/quotes, /workspace/quotes/[id]
  - **Element:** white prompt cards ("Add your name", "Add your business details", "Your business details and logo are not set…")
  - **Viewport/state:** 1440px and 390px
  - **Found:** name: title, text, "Add name" and "Not now". Business details on the list: title, text, "Add details" with no way to dismiss. Quote editor: one line of text with an inline "Quote settings" button and no title
  - **Expected:** one layout; the two business-details prompts lead to the same settings tab
  - **Reference:** compare the three pages listed
  - **Confidence:** measured
  - **Status:** fixed, [#358](https://github.com/Unilogic-SA/bids/pull/358). One prompt: title, one line, blue button and "Not now". Quotes and the quote editor share the same business-details prompt.

- [x] **UI-010 | Medium | Typography | Section headings on plain pages use six styles**
  - **Page:** /workspace/services, /services, /about, /guides/[slug], /tenders/province/[slug], /tenders/buyer/[slug]
  - **Element:** `h2` headings that sit directly on the page background
  - **Viewport/state:** all widths
  - **Found:** "What do you need help with?" 14px/600; "Before you respond" 14px/600; "How we work" 16px/600 with -0.4px letter spacing; About sections 16px/600 with normal letter spacing; "Recently closed" 16px/500; guide sections 20px/600; "Related collections" 12px/500 grey
  - **Expected:** no clear standard; one heading style per level
  - **Reference:** compare the headings listed; headings inside cards are consistent at 16px, weight 500
  - **Confidence:** measured
  - **Status:** fixed, [#355](https://github.com/Unilogic-SA/bids/pull/355). Section headings on the page background are 16px/600/24px; sections of guides, About, Privacy and Terms are 20px/600. Measured at 1440 and 390px.

- [x] **UI-011 | Medium | Typography | Inline text links have five styles**
  - **Page:** /guides/[slug], /about, /tenders/province/[slug], /tenders/buyer/[slug], sign-in pages, /tenders/[id]
  - **Element:** links inside or next to body text
  - **Viewport/state:** all widths, default
  - **Found:** guides: underlined, weight 500. About: underlined, weight 400, black. "Read about our sources and coverage": underlined, grey. "City of Tshwane" under "Main buyers": black, no underline. "Use the tender response checklist", "Eskom website", "All buyers", "All Eskom tenders": blue #1447e6, weight 500, no underline
  - **Expected:** no clear standard; one style for links in text and one for stand-alone links
  - **Reference:** on /tenders/province/gauteng three of these styles appear on one page
  - **Confidence:** measured
  - **Status:** fixed, [#355](https://github.com/Unilogic-SA/bids/pull/355). Two shared styles: `link-text` (weight 500, underlined) and `link-alone` (weight 500, primary). Checked in light and dark.

- [x] **UI-012 | Medium | Components | Empty states come in five layouts**
  - **Page:** / (no results), /workspace > Done, Settings > Clients, quote editor with no lines, bid dialog with no files or to-dos
  - **Element:** message shown when a list has no items
  - **Viewport/state:** 1440px, empty
  - **Found:** Discover: white card, left-aligned title, text and button, 24px 20px padding. Bids > Done: plain text, no card. Settings > Clients: dashed border, centred. Quote lines: solid border, left-aligned. Bid dialog: 12px grey text
  - **Expected:** no clear standard; one empty-state pattern for full lists and one for sections inside a card
  - **Reference:** compare the five locations listed
  - **Confidence:** measured
  - **Status:** fixed, [#358](https://github.com/Unilogic-SA/bids/pull/358). `ListEmpty` for whole lists (the pattern Bids, To-dos and Quotes already used: left-aligned, no card) and `SectionEmpty` for sections in a card or dialog (one 14px grey line). All five places, plus the calendar, the collection pages and the tender Documents card, use them.

- [x] **UI-013 | Medium | Size | Form fields on sign-in pages are 40px high, 32px elsewhere**
  - **Page:** /sign-in, /sign-up, /forgot-password
  - **Element:** inputs and buttons (`main input`, `main button`)
  - **Viewport/state:** 1440px, 768px and 390px
  - **Found:** 40px high
  - **Expected:** 32px high
  - **Reference:** inputs and default buttons in Settings, Discover filters, New to-do and the request form on /services/tender-drafting
  - **Confidence:** measured
  - **Status:** fixed, [#354](https://github.com/Unilogic-SA/bids/pull/354). 32px inputs and buttons on all sign-in pages.

- [x] **UI-014 | Medium | Shape and depth | Message boxes have a different shape from cards**
  - **Page:** /workspace and /workspace/quotes ("Add your name", "Add your business details"), /workspace/quotes/[id] (sent and business-details messages), /tenders/[id] (compulsory briefing)
  - **Element:** message boxes (`[data-slot=alert]`)
  - **Viewport/state:** 1440px, 768px and 390px
  - **Found:** radius 10px, padding 8px 10px, real 1px border
  - **Expected:** radius 12px, padding 16px, 1px outline
  - **Reference:** white cards directly next to them on the same pages (`[data-slot=card]`, list cards, section cards)
  - **Confidence:** measured
  - **Status:** fixed, [#354](https://github.com/Unilogic-SA/bids/pull/354). Radius 12px, padding 16px and a 1px outline, set in the shared `Alert`.

- [x] **UI-015 | Medium | Text | Rand amounts are written two ways**
  - **Page:** /workspace and /workspace/quotes, /workspace/quotes/[id]
  - **Element:** quote chip in a bid row, compared with totals on the quotes pages
  - **Viewport/state:** all widths
  - **Found:** "R375 000" on /workspace (no space after R, no cents)
  - **Expected:** "R 375 000,00"
  - **Reference:** "R 45 000,00" in the quote list, line list and Summary card
  - **Confidence:** measured
  - **Status:** fixed, [#355](https://github.com/Unilogic-SA/bids/pull/355). The quote chip in a bid row shows "R 378 450,00". Price bands in Quote settings also have the space after R, and stay without cents.

- [x] **UI-016 | Medium | States | Loading placeholders do not match the loaded page**
  - **Page:** /workspace, /workspace/quotes, /workspace/quotes/[id], /workspace/services
  - **Element:** grey placeholders shown while loading (`main [data-slot=skeleton]`)
  - **Viewport/state:** 1440px, loading
  - **Found:** Bids and Quotes: a dividing line under the header and 36px high controls. Quote editor: the placeholder of the quote list. Services: a second column 352px wide and cards 745px wide
  - **Expected:** the shape of the loaded page: no line under the header, 28px and 32px controls, the quote form for a quote, one 576px card on Services
  - **Reference:** the placeholder on /workspace/calendar has the same title, 32px high at y=88, and the same two columns as the loaded page
  - **Confidence:** measured
  - **Status:** fixed, [#358](https://github.com/Unilogic-SA/bids/pull/358). No line; 28px buttons and 32px controls; quotes and the quote editor have their own loading shapes (header, client and lines cards, summary); Services loads one 576px card.

- [x] **UI-017 | Medium | States | Form errors are shown in three ways**
  - **Page:** /workspace/calendar > New to-do, /services/tender-drafting, Settings > Clients, /sign-in, Settings > Team, feedback dialog
  - **Element:** forms submitted with missing or wrong values
  - **Viewport/state:** 1440px, error state
  - **Found:** New to-do and the request form: red label, red field border and a red 14px message. Settings > Clients and /sign-in: the browser's own pop-up message, no red state. Feedback and invite forms: the button stays disabled and no message is shown
  - **Expected:** red label, border and message under the field
  - **Reference:** New to-do on /workspace/calendar and /services/tender-drafting, which match each other exactly
  - **Confidence:** measured
  - **Status:** fixed, [#358](https://github.com/Unilogic-SA/bids/pull/358). `useFieldErrors` shows a red label, red border and 14px message under the field on sign-in, sign-up, password reset, the email code dialog, Settings (Clients, Team, General, Quotes); Feedback and Invite stay enabled and say what is missing. The Team invite error was seen in the final pass.

- [x] **UI-018 | Medium | States | Success messages appear in three ways or not at all**
  - **Page:** tender page, bid dialog, quote editor, Settings
  - **Element:** feedback after an action succeeds
  - **Viewport/state:** 1440px, success state
  - **Found:** saving a tender, changing a quote status, deleting a quote, bid or to-do, marking a briefing attended: toast at the bottom right. Settings > Quotes and Settings > Profile photo: green tick with "Quote settings saved" or "Photo saved" inside the dialog. Adding a to-do: small grey "Saved". Adding or deleting a file in a bid, and adding or removing a client in Settings: no message
  - **Expected:** a toast
  - **Reference:** `[data-sonner-toast]` shown for tenders and quotes
  - **Confidence:** measured
  - **Status:** fixed, [#358](https://github.com/Unilogic-SA/bids/pull/358). Every success is a toast: all Settings saves, photo, reset link, clients, invitations, to-do added, files added, renamed and deleted.

- [x] **UI-019 | Medium | States | Text links have five different hover effects**
  - **Page:** /tenders/buyers, /tenders/province/*, /tenders/[id], /about, guides, /sign-in
  - **Element:** links in and next to text
  - **Viewport/state:** 1440px, mouse hover
  - **Found:** buyer names: turn blue and get an underline. "CSD registration" and similar: turn blue. "Use the tender response checklist": underline only. "Forgot your password?": turns black and gets an underline. Links in About, guides, "Create account" and the contact email: no change
  - **Expected:** no clear standard; one hover effect per link style
  - **Reference:** compare /tenders/buyers with /about
  - **Confidence:** measured
  - **Status:** fixed, [#355](https://github.com/Unilogic-SA/bids/pull/355). Links in text turn primary on hover; stand-alone links get an underline. Measured on collection, buyer, tender, guide, About and sign-in pages.

- [x] **UI-020 | Medium | States | List rows react to hover in some lists and not in others**
  - **Page:** /, collection pages, /guides, /guides/[slug], 404 page, /workspace, /workspace/quotes
  - **Element:** clickable rows in lists
  - **Viewport/state:** 1440px, mouse hover
  - **Found:** tender and guide rows: grey tint #f3f3f5 at 50% and underlined title. 404 "Popular pages": tint only. "Related guides": underline only. Rows on Bids and Quotes: no change
  - **Expected:** tint and underlined title
  - **Reference:** tender rows on / and guide rows on /guides
  - **Confidence:** measured
  - **Status:** fixed, [#354](https://github.com/Unilogic-SA/bids/pull/354). Tint and underlined title on Bids, Quotes, To-dos, "Popular pages" and "Related guides".

- [x] **UI-021 | Medium | Colour | Status labels lose their colour tint in dark mode**
  - **Page:** /workspace, /workspace/quotes
  - **Element:** status buttons in table rows (`tbody [data-slot=dropdown-menu-trigger]`)
  - **Viewport/state:** 1440px and 390px, dark mode
  - **Found:** "Submitted" and "Saved" both have the same #262628 background and a visible 1px white border at 20%. Only the text colour differs
  - **Expected:** a tinted background per status and no visible border, as in light mode (#e5fcee for "Submitted", #f4f4f5 for "Saved")
  - **Reference:** the "Closed" badge on /tenders/ocds-9t57fa-179030 keeps its red tint in dark mode
  - **Confidence:** measured
  - **Status:** fixed, [#354](https://github.com/Unilogic-SA/bids/pull/354). Status labels keep their tint and have no border in dark mode.

- [x] **UI-022 | Medium | Colour | Page background is white when signed out and light grey when signed in**
  - **Page:** every public page, for example /, /tenders, /tenders/[id], /services, /guides, /about
  - **Element:** page background (`body`)
  - **Viewport/state:** 1440px, 768px and 390px, light theme
  - **Found:** #ffffff when signed out, the same white as the cards on it
  - **Expected:** #fafafa
  - **Reference:** the same pages when signed in, where white cards stand out from the grey background
  - **Confidence:** measured
  - **Status:** fixed, [#354](https://github.com/Unilogic-SA/bids/pull/354). One #fafafa page background, signed in or out. The signed-out header is white, like the signed-in one.

- [x] **UI-023 | Medium | States | Failed saves are shown in five ways**
  - **Page:** /workspace?bid=… , /workspace/quotes, /workspace/quotes/[id], Settings > Quotes, Settings > Profile > photo
  - **Element:** message shown when the server cannot be reached
  - **Viewport/state:** 1440px, request failed
  - **Found:** Adding a to-do: red 12px text under the field, no icon. Undoing briefing attendance: toast. Changing a quote status in the list: toast. Quote editor: red "Not saved" with a blue "Retry" button in the header. Settings > Quotes and photo: red 12px text with an alert icon and no button
  - **Expected:** no clear standard; one pattern for actions and one for forms
  - **Reference:** compare the five places; block all requests in the browser developer tools and repeat each action
  - **Confidence:** measured
  - **Status:** fixed, [#358](https://github.com/Unilogic-SA/bids/pull/358). Two patterns. Actions: an error toast (to-dos, photo, signing out, switching workspace, invitations). Forms and confirmations: a 14px red message beside the button. The quote editor saves by itself, so it keeps "Not saved" with Retry.

- [x] **UI-024 | Low | Size | Toast action button differs from every other small button**
  - **Page:** any page after saving a tender (measured on /tenders/ocds-9t57fa-182761)
  - **Element:** "View" button in the "Saved to Your workspace" toast (`[data-sonner-toast] button`)
  - **Viewport/state:** 1440px, toast visible
  - **Found:** 32px high, 12px text, 12px side padding, 10px radius
  - **Expected:** 28px high, 12.8px text, 10px side padding, 8px radius
  - **Reference:** small buttons such as Apply on / and "View in workspace" and Download on tender pages
  - **Confidence:** measured
  - **Status:** fixed, [#354](https://github.com/Unilogic-SA/bids/pull/354). 28px, 12.8px text, 10px side padding, 8px radius.

- [x] **UI-025 | Low | Alignment | Drawer titles are centred in some drawers and left-aligned in others**
  - **Page:** / (Filters and Sort drawers) and every page (Notifications drawer)
  - **Element:** drawer title (`[data-slot=drawer-title]`)
  - **Viewport/state:** 390px, drawer open
  - **Found:** "Search and filters" and "Sort by" are centred
  - **Expected:** left-aligned at x=16
  - **Reference:** the Notifications drawer title starts at x=16, and all desktop dialog titles are left-aligned
  - **Confidence:** measured
  - **Status:** fixed, [#354](https://github.com/Unilogic-SA/bids/pull/354). Left-aligned at x=16.

- [x] **UI-026 | Low | Colour | Close icon is black in some dialogs and grey in others**
  - **Page:** Settings dialog, bid dialog, feedback, submission, statuses and preview dialogs
  - **Element:** X button at the top right (`[data-slot=dialog-close]`, `[data-slot=drawer-close]`)
  - **Viewport/state:** 1440px and 390px
  - **Found:** grey (#71717b) in Settings at 1440px and in the bid drawer at 390px
  - **Expected:** black (#09090b)
  - **Reference:** every other dialog, the bid dialog at 1440px and Settings at 390px
  - **Confidence:** measured
  - **Status:** fixed, [#354](https://github.com/Unilogic-SA/bids/pull/354). Black everywhere.

- [x] **UI-027 | Low | Spacing | Close button is 16px from the edge in Settings and 8px elsewhere**
  - **Page:** Settings dialog compared with all other dialogs
  - **Element:** X button at the top right
  - **Viewport/state:** 1440px
  - **Found:** 16px from the top and right edges
  - **Expected:** 8px from the top and right edges
  - **Reference:** feedback, bid, submission, statuses and document preview dialogs
  - **Confidence:** measured
  - **Status:** fixed, [#354](https://github.com/Unilogic-SA/bids/pull/354). 8px from the top and right edges.

- [x] **UI-028 | Low | Colour | Two greys are used for secondary status text**
  - **Page:** /workspace (status buttons) and / ("Saved" marker on tender rows)
  - **Element:** text and chevron of the "Saved" status button (`button[aria-label^="Change status"]`)
  - **Viewport/state:** all widths
  - **Found:** #4a5565
  - **Expected:** #71717b
  - **Reference:** the dot in the same button and all other secondary text in the app use #71717b
  - **Confidence:** measured
  - **Status:** fixed, [#354](https://github.com/Unilogic-SA/bids/pull/354). #71717b text and chevron.

- [x] **UI-029 | Low | Text | Delete confirmations are worded in three ways**
  - **Page:** /workspace?bid=… > More actions > Delete; /workspace?bid=… > Files > Delete; /workspace/quotes/[id] > Delete quote
  - **Element:** confirmation dialog title and button
  - **Viewport/state:** all widths
  - **Found:** bid: "Permanently delete this bid?" with "Delete permanently". Quote: "Delete quote 2?" with "Delete quote". File: "Delete [file name]?" with "Delete"
  - **Expected:** no clear standard; one pattern for all three
  - **Reference:** all three deletions are permanent
  - **Confidence:** measured
  - **Status:** fixed, [#355](https://github.com/Unilogic-SA/bids/pull/355). "Delete this bid?" with "Delete bid", "Delete quote 2?" with "Delete quote", "Delete [file]?" with "Delete file". Bulk deletes and messages follow the same pattern.

- [x] **UI-030 | Low | Typography | Body text has three different sizes and line heights**
  - **Page:** /guides/[slug], /about, /privacy, /terms, /services
  - **Element:** paragraphs in long-form text (`main section p`)
  - **Viewport/state:** all widths
  - **Found:** guides 16px / 28px line; About, Privacy, Terms 14px / 28px line; Services 14px / 24px line
  - **Expected:** no clear standard; one style for long-form text
  - **Reference:** all three page types share the same header, title and 24px side padding
  - **Confidence:** measured
  - **Status:** fixed, [#355](https://github.com/Unilogic-SA/bids/pull/355). Guides, About, Privacy and Terms are 16px with 28px lines. /services has no long-form text, so its short descriptions keep the 14px/24px description style.

- [x] **UI-031 | Low | Shape and depth | Page header has a dividing line on some public pages and none on others**
  - **Page:** with line: /tenders, /tenders/province/*, /tenders/industry/*, /tenders/buyer/*, /tenders/buyers, /tenders/[id]. Without: /services, /services/tender-drafting, /guides, /guides/[slug], /about, /privacy, /terms
  - **Element:** page header block that holds the breadcrumb, title and description (`main header`, or `header` just before `main`)
  - **Viewport/state:** 1440px, 768px and 390px
  - **Found:** 1px #d8d8dd bottom border on the first group, 0px on the second
  - **Expected:** no clear standard; the same treatment for the same header block
  - **Reference:** both groups use the same breadcrumb at y=94 and title at y=136 at 1440px
  - **Confidence:** measured
  - **Status:** fixed, [#355](https://github.com/Unilogic-SA/bids/pull/355). No dividing line under any page header, as on most page types. Loading screens match.

- [x] **UI-032 | Low | Spacing | Gap between page header and content varies from 20px to 32px**
  - **Page:** /tenders/[id], /tenders/province/*, /tenders/industry/*, /services, /services/tender-drafting, compared with /tenders, /tenders/buyers, /tenders/buyer/*, /guides, /about, /privacy, /terms
  - **Element:** top padding of `main`
  - **Viewport/state:** 1440px and 768px; also 390px
  - **Found:** 1440px: 20px on tender pages, 24px on province, industry and both services pages. 768px: 20px on tender, province and industry pages, 24px on services. 390px: 20px on tender, province and industry pages, 32px on guide articles
  - **Expected:** 32px at 1440px and 768px, 24px at 390px
  - **Reference:** /tenders, /tenders/buyers, /tenders/buyer/eskom, /guides (1440px), /about, /privacy and /terms
  - **Confidence:** measured
  - **Status:** fixed, [#355](https://github.com/Unilogic-SA/bids/pull/355). 32px at 1440 and 768px and 24px at 390px on every page listed, measured.

- [x] **UI-033 | Low | Spacing | Space above the footer varies from 24px to 56px**
  - **Page:** /tenders/province/*, /tenders/industry/*, /tenders/buyer/*, /tenders/buyers, /services, /guides, /services/tender-drafting, /guides/[slug], /about, /privacy, /terms
  - **Element:** bottom padding of `main`
  - **Viewport/state:** 1440px
  - **Found:** 24px on province and industry pages; 32px on /tenders, buyer pages, A to Z, About, Privacy and Terms; 48px on tender drafting and guide articles; 56px on /services and /guides
  - **Expected:** 32px
  - **Reference:** 32px is the most common value (6 of the page types listed)
  - **Confidence:** measured
  - **Status:** fixed, [#355](https://github.com/Unilogic-SA/bids/pull/355). 32px at 1440 and 768px and 24px at 390px on every page listed, measured.

- [x] **UI-034 | Low | Components | Footer is missing on workspace pages**
  - **Page:** /workspace, /workspace/calendar, /workspace/quotes, /workspace/services
  - **Element:** page footer with About, Privacy, Terms and Analytics preferences (`footer nav[aria-label="About OpenBids"]`)
  - **Viewport/state:** 1440px, 768px and 390px, signed in
  - **Found:** no footer
  - **Expected:** footer present
  - **Reference:** every other signed-in page, including /, /tenders, /services and /guides
  - **Confidence:** measured
  - **Status:** fixed, [#355](https://github.com/Unilogic-SA/bids/pull/355). The one-line footer is on Bids, Calendar, Quotes, the quote editor and Services, above the phone tab bar.

- [x] **UI-035 | Low | Alignment | Mobile back arrow sits 1px right of the page content**
  - **Page:** every page with a mobile back link: /tenders and its sub-pages, /tenders/[id], /services/tender-drafting, /guides/[slug], /about, /privacy, /terms, quote editor
  - **Element:** back link arrow at the top of the page (`a[aria-label^="Back to"] svg`)
  - **Viewport/state:** 390px, default
  - **Found:** arrow box starts at x=17
  - **Expected:** x=16
  - **Reference:** the page title and text below it start at x=16
  - **Confidence:** measured
  - **Status:** fixed, [#354](https://github.com/Unilogic-SA/bids/pull/354). The arrow starts at x=16.

- [x] **UI-036 | Low | Text | Apostrophes are straight in some places and curly in others**
  - **Page:** straight: /services, /workspace/services, /services/tender-drafting, feedback dialog, "Add the client's name" in the quote editor. Curly: guides, /about, /privacy, /terms, Settings, collection pages, /forgot-password
  - **Element:** apostrophes in interface text, for example "Your response drafted against the tender's own criteria"
  - **Viewport/state:** all widths
  - **Found:** straight ' on the first group
  - **Expected:** curly ’
  - **Reference:** "Don’t have an account?" on /sign-in, "The buyer’s tender documents" on /tenders/province/gauteng
  - **Confidence:** measured
  - **Status:** fixed, [#355](https://github.com/Unilogic-SA/bids/pull/355). Curly apostrophes in all interface text and customer emails. Admin pages are not part of the audit and were left.

- [x] **UI-037 | Low | Text | American and British spelling are mixed**
  - **Page:** /about, /terms, /guides/reading-a-tender-notice
  - **Element:** "organizes", "catalog", "synchronized", "synchronization" (About), "organizes" (Terms), "finalize" (guide)
  - **Viewport/state:** all widths
  - **Found:** American spelling
  - **Expected:** British spelling: "organises", "catalogue", "synchronised", "synchronisation", "finalise"
  - **Reference:** "Organisation name" placeholder in the quote editor, and the South African tender text across the site
  - **Confidence:** measured
  - **Status:** fixed, [#355](https://github.com/Unilogic-SA/bids/pull/355). "organises", "catalogue", "synchronised", "synchronisation" and "finalise".

- [x] **UI-038 | Low | Spacing | Card padding is 16px, 20px or 24px**
  - **Page:** /tenders/[id] (16px), Settings, quote editor and /services/tender-drafting (20px), /services and /workspace/services (24px)
  - **Element:** white cards (12px radius, 1px outline)
  - **Viewport/state:** 1440px
  - **Found:** 16px, 20px and 24px
  - **Expected:** no clear standard; one padding for one card style
  - **Reference:** all listed cards share the same background, radius and outline
  - **Confidence:** measured
  - **Status:** fixed, [#354](https://github.com/Unilogic-SA/bids/pull/354). 16px in Settings, quote editor, Services, tender drafting, collections and guide rows.

- [x] **UI-039 | Low | Text | Search fields describe the same action in different ways**
  - **Page:** header, /, 404 page, /workspace, /workspace/quotes, To-dos tab
  - **Element:** search field placeholders
  - **Viewport/state:** 1440px, empty field
  - **Found:** "Search tenders" (header), "Number, buyer, keyword" (Discover, collection and 404 pages), "Search your workspace", "Find a to-do", "Search number, client or subject", "Search your bids"
  - **Expected:** no clear standard; one wording pattern, for example "Search …"
  - **Reference:** four of the six start with "Search"
  - **Confidence:** measured
  - **Status:** fixed, [#355](https://github.com/Unilogic-SA/bids/pull/355). All start with "Search": "Search tenders" everywhere tenders are searched, "Search your workspace", "Search your to-dos", "Search your bids", "Search number, client or subject".

- [x] **UI-040 | Low | Components | Header search is missing on two pages**
  - **Page:** / and /tenders
  - **Element:** "Search tenders" field with the ⌘K hint in the top header (`header [data-slot=input-group]`)
  - **Viewport/state:** 1440px
  - **Found:** no search field in the header
  - **Expected:** 386px wide search field to the right of the sidebar toggle
  - **Reference:** every other signed-in page has it. / has its own search in the filter card, but /tenders has no search at all
  - **Confidence:** measured
  - **Status:** fixed, [#355](https://github.com/Unilogic-SA/bids/pull/355). The header search is on / and /tenders too, at every width.

- [x] **UI-041 | Low | Typography | Helper text under fields is larger on sign-in pages**
  - **Page:** /sign-up, /sign-in
  - **Element:** `[data-slot=field-description]`, for example "Use at least 8 characters, with uppercase and lowercase letters…"
  - **Viewport/state:** all widths
  - **Found:** 14px / 21px line
  - **Expected:** 12px / 16px line
  - **Reference:** helper text on /services/tender-drafting ("From your saved bids.") and in Settings
  - **Confidence:** measured
  - **Status:** fixed, [#354](https://github.com/Unilogic-SA/bids/pull/354). 12px on a 16px line.

- [x] **UI-042 | Low | Size | Main button in the page header has two sizes**
  - **Page:** /tenders, 404 page, /services/tender-drafting (mobile) compared with /workspace, /workspace/quotes, /tenders/[id]
  - **Element:** blue button in the page header
  - **Viewport/state:** 1440px; 390px for tender drafting
  - **Found:** 32px high, 14px text, 10px radius on the first group
  - **Expected:** 28px high, 12.8px text, 8px radius
  - **Reference:** "Browse tenders" on /workspace, "New quote" on /workspace/quotes, "Save" and "View in workspace" on tender pages
  - **Confidence:** measured
  - **Status:** fixed, [#354](https://github.com/Unilogic-SA/bids/pull/354). 28px small buttons in those headers.

- [x] **UI-043 | Low | Typography | Dropdowns and date fields keep small text on touch tablets**
  - **Page:** / (Filters drawer), /services/tender-drafting, /workspace/quotes/[id]
  - **Element:** dropdowns (`[data-slot=select-trigger]`) and date fields (`button[data-slot=popover-trigger]` with a calendar icon) next to text inputs
  - **Viewport/state:** 768px on a touch device
  - **Found:** 14px text
  - **Expected:** 16px
  - **Reference:** text inputs in the same forms are 16px at 768px, and at 390px all of them are 16px
  - **Confidence:** measured
  - **Status:** fixed, [#354](https://github.com/Unilogic-SA/bids/pull/354). 16px on touch screens, like the inputs beside them.

- [x] **UI-044 | Low | Spacing | Small buttons with an icon have 6px or 10px on the icon side**
  - **Page:** 10px: "Create quote" (bid dialog), "Quote settings" and "New quote" (/workspace/quotes), "Customer view", "Download PDF", "Mark as sent", "New revision", "Move back to draft", "Link to a bid" (quote editor), "Refresh" (lists). 6px: "Save" (tender page), "Copy link" and "Share" (guides), "Reset" (filters), "Add files" (bid dialog)
  - **Element:** 28px buttons with a leading 14px icon (`[data-slot=button]`)
  - **Viewport/state:** all widths
  - **Found:** 10px between the button edge and the icon
  - **Expected:** 6px on the icon side, 10px on the text side
  - **Reference:** "Save" on tender pages and "Copy link" on guides
  - **Confidence:** measured
  - **Status:** fixed, [#354](https://github.com/Unilogic-SA/bids/pull/354). 6px on the icon side.

- [x] **UI-045 | Low | States | Breadcrumb links react to hover on tender pages only**
  - **Page:** /tenders, collection pages, /tenders/[id], guides, /about, /services/tender-drafting
  - **Element:** grey links in the breadcrumb (`nav[aria-label=breadcrumb] a`)
  - **Viewport/state:** 1440px, mouse hover
  - **Found:** on /tenders/[id], "Discover" turns from #71717b to #09090b. The second link there (province) and all breadcrumb links on the other pages do not change
  - **Expected:** the same hover on every breadcrumb link: text turns #09090b
  - **Reference:** the first breadcrumb link on /tenders/[id]; footer links also turn #09090b
  - **Confidence:** measured
  - **Status:** fixed, [#354](https://github.com/Unilogic-SA/bids/pull/354). Every breadcrumb link turns #09090b on hover.

- [x] **UI-046 | Low | States | Focus ring has three strengths**
  - **Page:** 2px: tender rows, sidebar items. 3px at 30%: guide rows, "Related guides". 3px at 50%: buttons, fields, cards on /tenders, related collections
  - **Element:** ring shown on keyboard focus (`:focus-visible`)
  - **Viewport/state:** 1440px, keyboard focus
  - **Found:** 2px, and 3px at 30% opacity, on the first two groups
  - **Expected:** 3px at 50% opacity
  - **Reference:** all buttons and form fields
  - **Confidence:** measured
  - **Status:** fixed, [#354](https://github.com/Unilogic-SA/bids/pull/354). 3px at 50% on tender rows, sidebar items, guide rows, tab bar, logo and greeting. Measured in the final pass: 116 focused controls on six pages, all 3px at 50%. Text links keep the browser's own outline in the same colour.

- [x] **UI-047 | Low | Text | Failed-save messages use different wording for the same advice**
  - **Page:** /workspace?bid=…, /workspace/quotes, Settings > Quotes, Settings > Profile > photo
  - **Element:** text of the failure message
  - **Viewport/state:** all widths, request failed
  - **Found:** "Couldn’t add “[name]”. Try again" (to-do), "Your change could not be saved. Please retry." (briefing), "Quote 2 couldn’t be updated. Check your connection and try again." (quote status), "Quote settings could not be saved. Retry." and "Your photo could not be saved. Retry." (Settings)
  - **Expected:** no clear standard; "couldn’t" or "could not", and "try again" or "retry", used the same way everywhere
  - **Reference:** compare the five messages
  - **Confidence:** measured
  - **Status:** fixed, [#355](https://github.com/Unilogic-SA/bids/pull/355). "… could not be …" and "Try again." everywhere, on screen and in server messages.

- [x] **UI-048 | Low | States | "Retry" is a grey outline button in two places and a blue button in two others**
  - **Page:** /workspace and /workspace/quotes compared with /workspace/calendar and /workspace/quotes/[id]
  - **Element:** retry button after a failed load or save
  - **Viewport/state:** 1440px, request failed
  - **Found:** Bids and Quotes lists: outline, #fafafa background, #71717b text. Calendar ("Retry account") and quote editor: filled #1447e6
  - **Expected:** no clear standard; one style for the same action
  - **Reference:** all four buttons are 28px high and repeat the failed request
  - **Confidence:** measured
  - **Status:** fixed, [#354](https://github.com/Unilogic-SA/bids/pull/354). All primary.

- [x] **UI-049 | Low | Colour | Failed-load messages are grey while failed-save messages are red**
  - **Page:** /workspace, /workspace/quotes, /workspace/calendar
  - **Element:** message box text (`[data-slot=alert-description]`), for example "Your quotes could not be loaded."
  - **Viewport/state:** 1440px, request failed
  - **Found:** #71717b with no icon, the same look as the "Add your name" prompt
  - **Expected:** #e7000b
  - **Reference:** failed saves in the bid dialog, quote editor and Settings are #e7000b
  - **Confidence:** measured
  - **Status:** fixed, [#354](https://github.com/Unilogic-SA/bids/pull/354). Failed loads use one red message with a primary "Retry" (`LoadFailure`).

- [x] **UI-050 | Low | Text | The About page has two names in the two footers**
  - **Page:** footer when signed in and footer when signed out
  - **Element:** footer link to /about
  - **Viewport/state:** all widths
  - **Found:** "About & sources" when signed out
  - **Expected:** "About"
  - **Reference:** footer when signed in; the page title is "About OpenBids and our sources"
  - **Confidence:** measured
  - **Status:** fixed, [#355](https://github.com/Unilogic-SA/bids/pull/355). "About" in both footers.

## 4. Page-by-page issues

### Header, sidebar and mobile navigation (all pages)

- [x] **UI-051 | High | Colour | Selected tab is the hardest one to see in dark mode**
  - **Page:** every page with the mobile bottom bar
  - **Element:** selected item in the bottom bar (`nav[aria-label="Main sections"] a[aria-current]`)
  - **Viewport/state:** 390px, dark mode, selected state
  - **Found:** icon and label #193cb8 on #171719, contrast 2.0:1. Unselected items are lighter, #9f9fa9
  - **Expected:** selected item more prominent than the others, for example #50a2ff
  - **Reference:** the account avatar in the same view uses #50a2ff for blue text; in light mode the selected item is the most prominent (#1447e6)
  - **Confidence:** measured
  - **Status:** fixed, [#353](https://github.com/Unilogic-SA/bids/pull/353). Blue text now has one token (`--primary-text`), so it also applies to the active tab. Measured #50a2ff in dark mode and #1447e6 in light.

- [x] **UI-052 | Medium | Alignment | Logo is off-centre in the collapsed sidebar**
  - **Page:** every signed-in page with the sidebar collapsed
  - **Element:** blue workspace logo at the top of the sidebar (`[data-slot=sidebar-header] button svg`, first)
  - **Viewport/state:** 1440px with the sidebar collapsed; 768px by default
  - **Found:** logo starts at x=12
  - **Expected:** x=16
  - **Reference:** all navigation icons below it start at x=16 and are the same 16px size
  - **Confidence:** measured
  - **Status:** fixed, [#358](https://github.com/Unilogic-SA/bids/pull/358). x=16, in line with the icons below it.

- [x] **UI-053 | Low | Size | Sidebar toggle is larger than the other header buttons**
  - **Page:** every signed-in page (measured on /)
  - **Element:** "Toggle Sidebar" icon button, left of the top header (`header[aria-label="OpenBids app header"] [data-slot=tooltip-trigger]`, first)
  - **Viewport/state:** 1440px, default
  - **Found:** 36 x 36px
  - **Expected:** 32 x 32px
  - **Reference:** the Notifications button (32 x 32px) and Account menu button (32px high) in the same header
  - **Confidence:** measured
  - **Status:** fixed, [#358](https://github.com/Unilogic-SA/bids/pull/358). Same size as the other header buttons, 30px after the compact pass (see the Progress log).

- [x] **UI-054 | Low | Shape and depth | Notifications button is a circle while the sidebar toggle is a rounded square**
  - **Page:** every signed-in page (measured on /)
  - **Element:** Notifications bell button in the header (`button[aria-label="Notifications"]`)
  - **Viewport/state:** 1440px, hover/focus shape
  - **Found:** fully round (pill radius)
  - **Expected:** border-radius 8px
  - **Reference:** the sidebar toggle and Account menu button in the same header both use 8px
  - **Confidence:** measured
  - **Status:** fixed, [#358](https://github.com/Unilogic-SA/bids/pull/358). All header icon buttons share one rounded-square shape, 6px after the compact pass.

- [x] **UI-055 | Low | Alignment | Mobile header avatar overshoots the page's right gutter by 3px**
  - **Page:** every signed-in page (measured on /)
  - **Element:** account avatar in the mobile header (`button[aria-label="Account menu"] [data-slot=avatar-fallback]`)
  - **Viewport/state:** 390px, default
  - **Found:** avatar right edge at x=377 (13px from the screen edge)
  - **Expected:** right edge at x=374 (16px from the screen edge)
  - **Reference:** the logo starts at x=16 on the left, and page content on / runs from x=16 to x=374
  - **Confidence:** measured
  - **Status:** fixed, [#358](https://github.com/Unilogic-SA/bids/pull/358). Avatar ends at x=374.

- [x] **UI-056 | Low | Spacing | Workspace menu items have less side padding than Account menu items**
  - **Page:** every signed-in page (measured on /)
  - **Element:** items in the workspace switcher menu (`[data-slot=dropdown-menu-item]`, for example "Manage team")
  - **Viewport/state:** 1440px, workspace menu open
  - **Found:** padding 4px 6px
  - **Expected:** padding 4px 10px
  - **Reference:** the same "Manage team" item in the Account menu uses 4px 10px
  - **Confidence:** measured
  - **Status:** fixed, [#354](https://github.com/Unilogic-SA/bids/pull/354). 4px 10px.

- [x] **UI-057 | Low | Typography | "Workspaces" menu heading has a different weight on mobile**
  - **Page:** every signed-in page (measured on /)
  - **Element:** "Workspaces" label (`[data-slot=dropdown-menu-label]`)
  - **Viewport/state:** 390px Account menu compared with 1440px workspace switcher
  - **Found:** weight 400, padding 4px 10px at 390px
  - **Expected:** weight 500 as in the desktop workspace switcher (no clear standard for the padding: 4px 6px there)
  - **Reference:** "Workspaces" label at the top of the desktop workspace switcher menu is 12px, weight 500
  - **Confidence:** measured
  - **Status:** fixed, [#354](https://github.com/Unilogic-SA/bids/pull/354). Weight 500 and padding 4px 10px in both menus.

- [x] **UI-058 | Low | Spacing | Open mobile search field sits 8px outside the page margin**
  - **Page:** every page except / and /tenders
  - **Element:** search bar that opens from the header search icon (`header form[role=search] [data-slot=input-group]`)
  - **Viewport/state:** 390px, search open
  - **Found:** field starts at x=8
  - **Expected:** x=16
  - **Reference:** the logo it covers and the page content below it start at x=16
  - **Confidence:** measured
  - **Status:** fixed, [#358](https://github.com/Unilogic-SA/bids/pull/358). Open search starts at x=16.

- [x] **UI-059 | Low | Size | Header is 1px taller when signed out**
  - **Page:** every public page, for example /, /tenders, /services
  - **Element:** top header (`header[aria-label="OpenBids app header"]`)
  - **Viewport/state:** 1440px, 768px and 390px, signed out
  - **Found:** 57px high, so all content sits 1px lower (page title at y=89 instead of y=88)
  - **Expected:** 56px high
  - **Reference:** the same header when signed in; both have a 1px bottom border
  - **Confidence:** measured
  - **Status:** fixed, [#358](https://github.com/Unilogic-SA/bids/pull/358). 56px signed out and signed in, at all three widths (fixed in the shared header in batch 2).

- [x] **UI-060 | Low | Colour | Header is see-through when signed out and solid when signed in**
  - **Page:** every public page
  - **Element:** top header (`header[aria-label="OpenBids app header"]`)
  - **Viewport/state:** 1440px, 768px and 390px, signed out, page scrolled
  - **Found:** background #ffffff at 75% opacity
  - **Expected:** solid #ffffff
  - **Reference:** the same header when signed in
  - **Confidence:** measured
  - **Status:** fixed, [#358](https://github.com/Unilogic-SA/bids/pull/358). Solid background signed out (fixed in the shared header in batch 2).

### Notifications panel

- [x] **UI-061 | Low | Typography | Panel title has different type on desktop and mobile**
  - **Page:** every signed-in page (bell button)
  - **Element:** "Notifications" title in the panel
  - **Viewport/state:** 1440px popover compared with 390px drawer
  - **Found:** popover: 14px, weight 600
  - **Expected:** 16px, weight 500
  - **Reference:** the mobile drawer version and dialog titles across the app
  - **Confidence:** measured
  - **Status:** fixed, [#358](https://github.com/Unilogic-SA/bids/pull/358). 16px, weight 500 in both.

- [x] **UI-062 | Low | Typography | Notification titles use a 13px size found nowhere else nearby**
  - **Page:** every signed-in page (bell button)
  - **Element:** first line of each notification ("Closed 14 Dec 2026, 02:00 SAST")
  - **Viewport/state:** 1440px and 390px, panel open
  - **Found:** 13px, weight 600
  - **Expected:** 14px, the size of item titles elsewhere
  - **Reference:** tender row titles and menu items are 14px; secondary text is 12px
  - **Confidence:** measured
  - **Status:** fixed, [#358](https://github.com/Unilogic-SA/bids/pull/358). 14px on a 20px line.

### Discover (/)

- [x] **UI-063 | Medium | Alignment | Search icon does not line up with the dropdown icons below it**
  - **Page:** /
  - **Element:** search button icon in the "Search" field of the filter card (`button[aria-label="Search tenders"] svg`)
  - **Viewport/state:** 1440px, default
  - **Found:** icon right edge is 4px from the field's right edge (x=520 in a field ending at x=524)
  - **Expected:** 9px from the field's right edge (x=515)
  - **Reference:** the up/down icons in the Region, Industry, Type and Sort dropdowns in the same card
  - **Confidence:** measured
  - **Status:** fixed, [#358](https://github.com/Unilogic-SA/bids/pull/358). The icon moved to the left of the field with UI-002, 9px from its edge as in the header search, so it no longer sits above the dropdown arrows.

- [x] **UI-064 | Medium | Text | Closing dates in one list use two formats**
  - **Page:** / and /?q=water (same rows appear in "More from …" on tender pages)
  - **Element:** date text at the right of each tender row
  - **Viewport/state:** 1440px, tenders closing soon compared with tenders closing next month
  - **Found:** "Closes 04 Feb 2027" (leading zero, year, no weekday or time) next to "Closes in 3 days / Mon, 28 Dec, 10:00" (weekday, time, no year)
  - **Expected:** one date format for closing dates
  - **Reference:** rows in the same list; the tender page itself writes "28 Dec 2026, 12:00 SAST"
  - **Confidence:** measured
  - **Status:** fixed, [#355](https://github.com/Unilogic-SA/bids/pull/355). Every row writes the date as "28 Dec 2026". Rows that close soon add the time in the same format.

- [x] **UI-065 | Low | Text | Filter placeholders use two punctuation styles**
  - **Page:** /
  - **Element:** placeholders of the Search and Buyer inputs in the filter card
  - **Viewport/state:** 1440px, empty fields
  - **Found:** "Number, buyer, keyword" has no ellipsis, "Buyer contains…" has one
  - **Expected:** the same punctuation for both placeholders
  - **Reference:** the two text inputs sit in the same filter card
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). Neither placeholder ends in punctuation: "Search tenders" and "Buyer name".

- [x] **UI-066 | Low | Text | Closing label switches between "Closing in" and "Closes in"**
  - **Page:** /
  - **Element:** closing countdown at the right of each tender row (`section[aria-label="Tender results"] a p`)
  - **Viewport/state:** 1440px and 390px, tenders closing within the hour compared with later ones
  - **Found:** "Closing in 34 minutes" on one row, "Closes in 3 days" on the next
  - **Expected:** one phrasing for the countdown
  - **Reference:** all rows more than a day away on / use "Closes in …"
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). "Closes in …" at every distance.

- [x] **UI-067 | Low | Alignment | Results list moves down 4px when a filter is active**
  - **Page:** / and /?q=water
  - **Element:** the count row and the results card (`section[aria-label="Tender results"]`)
  - **Viewport/state:** 1440px, no filter compared with one active filter chip
  - **Found:** results card starts at y=120 with a filter chip showing
  - **Expected:** results card starts at y=116
  - **Reference:** the unfiltered list on /; the 24px chip makes the row taller than the 20px count text
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). The count row keeps the height of a filter chip, so the list starts at the same place with and without filters (y=271 in all three cases at 1440px).

- [x] **UI-068 | Low | Text | Clearing filters has two names**
  - **Page:** / and /?q=zzzzqqq
  - **Element:** "Reset" button in the filter card and "Clear filters" button in the empty state
  - **Viewport/state:** 1440px, search with no results
  - **Found:** "Clear filters" in the empty state, "Reset" (with a rotate icon) in the filter card, both visible at once
  - **Expected:** one label for the same action
  - **Reference:** "Reset" is also the label in the mobile filter and sort drawers
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). "Clear filters" everywhere, the label the app already used most (Bids, Quotes, To-dos, empty states). "Reset" stays only in the Sort drawer, where it resets the order.

- [x] **UI-069 | Low | Text | Mobile drawer is titled "Search and filters" but contains no search field**
  - **Page:** /
  - **Element:** title of the drawer opened by the "Filters" button (`[data-slot=drawer-title]`)
  - **Viewport/state:** 390px and 768px, drawer open
  - **Found:** "Search and filters"; the drawer holds only Region, Buyer, Industry, Type, Reset and Apply
  - **Expected:** a title that matches the trigger label, "Filters"
  - **Reference:** the search field sits on the page above the button, not in the drawer
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). "Filters". On province and industry pages the drawer does hold a search field, so there it keeps "Search and filters".

- [x] **UI-070 | Low | Spacing | "Filters" and "Sort" halves of the mobile bar have different padding**
  - **Page:** /, /tenders/province/*, /tenders/industry/*
  - **Element:** the two halves of the "Filters / Closing soonest" bar (`button[data-slot=drawer-trigger]`)
  - **Viewport/state:** 390px
  - **Found:** "Filters" 6px left and right; sort 10px left and 6px right
  - **Expected:** the same padding on both halves
  - **Reference:** both halves are 177.5 x 28px with the same trailing chevron icon
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). 6px left and right on both halves.

- [x] **UI-071 | Low | Text | Some category labels are lowercase raw source values**
  - **Page:** /, /tenders/industry/security, /tenders/province/*
  - **Element:** category next to the factory icon in a tender row (`svg.tabler-icon-building-factory-2 + span`)
  - **Viewport/state:** all widths
  - **Found:** "services", "goods"
  - **Expected:** capitalised first letter, "Services", "Goods"
  - **Reference:** every other category label, for example "Services: General", "Civil engineering"
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). First letter is a capital in tender rows and Tender details.

### Tender detail (/tenders/[id])

- [x] **UI-072 | Medium | Text | Tender type is shown as a raw source value**
  - **Page:** all tender pages (measured on /tenders/ocds-9t57fa-179563 and /tenders/ocds-9t57fa-182761)
  - **Element:** "Tender type" value in the Tender details card
  - **Viewport/state:** all widths
  - **Found:** "Request for Bid(Open-Tender)", with no space before the bracket
  - **Expected:** the app's own label for this type, "Open bid"
  - **Reference:** "Open bid" is the option in the Type filter on /
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). Tender details use the names from the Type filter, for example "Open bid".

- [x] **UI-073 | Medium | Components | Compulsory briefing card is built differently from every other card**
  - **Page:** tenders with a compulsory briefing, for example ocds-9t57fa-178792 and -178822
  - **Element:** "Compulsory briefing" card (`main [data-slot=alert]`)
  - **Viewport/state:** 1440px, 768px and 390px
  - **Found:** radius 10px, padding 8px 10px, title 9px below the card edge and touching the labels (2px gap), text indented to x=315 at 1440px, values in grey #71717b
  - **Expected:** radius 12px, padding 16px, title 16px below the card edge with 12px below it, text at x=296, values in #09090b
  - **Reference:** the "Briefing" card on tenders with a non-compulsory briefing (ocds-9t57fa-181469), and the cards directly above and below it
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). Same card as its neighbours: 16px padding and title, black values.

- [x] **UI-074 | Low | Alignment | Closing date value sits 2px lower than the Published value**
  - **Page:** /tenders/ocds-9t57fa-179563 (all tender pages)
  - **Element:** values in the "Tender dates" row (`section[aria-label="Tender dates"] dd`)
  - **Viewport/state:** 1440px, default
  - **Found:** Closing deadline value starts at y=280, Published value at y=278
  - **Expected:** both values on the same line
  - **Reference:** the two labels above them start at the same y=260; the gap is 4px in one column and 2px in the other
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). All date values at the same y.

- [x] **UI-075 | Low | Alignment | "Documents" heading sits 1px lower than "About this tender"**
  - **Page:** all tender pages (measured on /tenders/ocds-9t57fa-179563)
  - **Element:** "Documents" card title compared with the left column's first card title
  - **Viewport/state:** 1440px, default
  - **Found:** 16px title with 24px line height
  - **Expected:** 16px title with 22px line height
  - **Reference:** "About this tender", "Tender details", "Delivery location" and "Contact" card titles on the same page
  - **Confidence:** measured
  - **Status:** fixed, [#354](https://github.com/Unilogic-SA/bids/pull/354). Card titles are 16px on a 24px line everywhere.

- [x] **UI-076 | Low | Alignment | Second column in Contact is 4px off from Tender details**
  - **Page:** all tender pages (measured on /tenders/ocds-9t57fa-179563)
  - **Element:** two-column lists in the "Tender details" and "Contact" cards
  - **Viewport/state:** 1440px, default
  - **Found:** Contact's second column starts at x=668 (32px gap)
  - **Expected:** x=664 (24px gap)
  - **Reference:** the second column ("Province") of the Tender details card directly above
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). 24px gap in Tender details, Briefing and Contact.

- [x] **UI-077 | Low | Alignment | Document icons sit 1px right of the card title**
  - **Page:** all tender pages (measured on /tenders/ocds-9t57fa-179563)
  - **Element:** file icons in the Documents card (`aside[aria-label="Tender documents"] button svg`)
  - **Viewport/state:** 1440px and 390px, default
  - **Found:** icon starts at x=1081
  - **Expected:** x=1080
  - **Reference:** the "Documents" title and description in the same card start at x=1080
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). Icon and title both at x=992.5.

- [x] **UI-078 | Low | Text | The same field is called "Province" here and "Region" in the filters**
  - **Page:** /tenders/[id] and /
  - **Element:** "Province" label in Tender details, "Region" label in the filter card
  - **Viewport/state:** all widths
  - **Found:** "Province" on tender pages, "Region" on /
  - **Expected:** one term
  - **Reference:** collection pages and URLs also use "province"
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). "Province" and "All provinces" in the filters, as on tender pages and in collection URLs. The `region` URL parameter is unchanged, so saved links still work.

- [x] **UI-079 | Low | Typography | Document type and date line is larger in the preview than in the list**
  - **Page:** all tender pages (measured on /tenders/ocds-9t57fa-182761)
  - **Element:** "PDF / Published 18 Dec 2026" line in the document preview dialog
  - **Viewport/state:** 1440px, preview open
  - **Found:** 14px
  - **Expected:** 12px
  - **Reference:** the same line under the file name in the Documents card
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). 12px.

- [x] **UI-080 | Low | Alignment | Breadcrumb and back link sit 8px higher than on other pages**
  - **Page:** all tender pages (measured on /tenders/ocds-9t57fa-182761)
  - **Element:** breadcrumb (`nav[aria-label=breadcrumb]`) at 1440px; back link (`a[aria-label^="Back to"]`) at 390px
  - **Viewport/state:** 1440px, 768px and 390px
  - **Found:** breadcrumb at y=86; back link at y=72
  - **Expected:** breadcrumb at y=94; back link at y=80
  - **Reference:** /tenders, collection pages, guides, /about, /services/tender-drafting and the quote editor
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). Breadcrumb at the same y as on a guide (127 with the notice bar showing); back link the same at 390px (162). The shared page header of batch 3a had already lined them up.

- [x] **UI-081 | Low | Behaviour | Back link does not return to the page the tender was opened from**
  - **Page:** tender pages opened from /
  - **Element:** back link at the top (`a[aria-label^="Back to"]`)
  - **Viewport/state:** 390px
  - **Found:** the link goes to the province page ("Gauteng", "Eastern Cape")
  - **Expected:** "Discover"
  - **Reference:** the back link on /about, /terms and /tenders goes to the top-level section
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). Opened from a list, the link already returned to that list. A tender opened from Discover in a new tab now says "Discover tenders" too.

- [x] **UI-082 | Low | Text | "Go to Documents" capitalises a common noun**
  - **Page:** all tender pages
  - **Element:** "Go to Documents" jump link
  - **Viewport/state:** 390px
  - **Found:** "Go to Documents"
  - **Expected:** "Go to documents"
  - **Reference:** every other button uses sentence case, for example "View in workspace", "Search all tenders"
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). "Go to documents".

- [x] **UI-083 | Low | Typography | Title size changes with the length of the title**
  - **Page:** long titles, for example ocds-9t57fa-182761 (181 characters), -177329, -180770. Shorter titles, for example -178792 (158 characters), -181469
  - **Element:** page title (`h1`)
  - **Viewport/state:** 1440px, 768px and 390px
  - **Found:** 20px / 28px line for titles of 171 characters or more (18px at 390px)
  - **Expected:** 24px / 32px line (20px / 28px line at 390px)
  - **Reference:** tenders with shorter titles, and the title on every other page
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). 24px/32px at 1440px and 20px/28px at 390px for every title. Very long titles still stop after four lines.

- [x] **UI-084 | Low | Text | Briefing type is in the title for one kind and in a badge for the other**
  - **Page:** ocds-9t57fa-178822 and -181469
  - **Element:** briefing card title
  - **Viewport/state:** all widths
  - **Found:** "Compulsory briefing" (type in the title) compared with "Briefing" plus an outlined "Non-compulsory" badge
  - **Expected:** no clear standard; the type shown in the same place for both kinds
  - **Reference:** compare the two tenders listed
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). Title "Briefing" with a badge for both kinds: "Compulsory" (keeps its warning icon) or "Non-compulsory".

- [x] **UI-085 | Low | Typography | "Special conditions" label is bolder than other labels**
  - **Page:** tenders with conditions, for example ocds-9t57fa-178792
  - **Element:** "Special conditions" label in the Conditions card (`dt`)
  - **Viewport/state:** all widths
  - **Found:** 12px, weight 500
  - **Expected:** 12px, weight 400
  - **Reference:** "Tender type", "Province", "Venue" and "Contact person" labels on the same page
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). 12px, weight 400, also when the text is collapsed.

- [x] **UI-086 | Low | Text | Date label changes when a tender closes**
  - **Page:** open tenders and closed tenders, for example ocds-9t57fa-181469 and -179030
  - **Element:** first label in the dates row (`section[aria-label="Tender dates"] dt`)
  - **Viewport/state:** all widths
  - **Found:** "Closing deadline" while open, "Closing date" when closed
  - **Expected:** one label
  - **Reference:** both show the same value in the same position
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). "Closing date" for open and closed tenders.

- [x] **UI-087 | Low | Text | "Closing Today" badge uses title case**
  - **Page:** tenders that close today, for example ocds-9t57fa-182053 on 25 December 2026
  - **Element:** status badge above the title (`header [data-slot=badge]`)
  - **Viewport/state:** all widths
  - **Found:** "Closing Today"
  - **Expected:** "Closing today"
  - **Reference:** all other labels and buttons use sentence case, for example "Closing deadline", "Tender type"
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). "Closing today".

- [x] **UI-088 | Low | Text | The same buyer is written "ESKOM" and "Eskom"**
  - **Page:** /, /tenders/[id], /tenders/buyer/eskom
  - **Element:** buyer name in tender rows and under the tender title, compared with headings and links
  - **Viewport/state:** all widths
  - **Found:** "ESKOM" in rows, under the title and in "ESKOM is asking for bids"; "Eskom" in "More from Eskom", "All Eskom tenders" and "Eskom tenders"
  - **Expected:** "Eskom"
  - **Reference:** other buyers use the same capitalisation in both places, for example "Rand Water"
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). "Eskom" on Discover, tender pages, Bids, Calendar, Quotes and Services. Display only, the stored name is unchanged.

### Bids (/workspace)

- [x] **UI-089 | Medium | Icons | "View" uses the icon that means "Filters" on Discover**
  - **Page:** /workspace (Bids and To-dos tabs)
  - **Element:** icons of the "Filter" and "View" buttons in the toolbar
  - **Viewport/state:** 1440px, 768px and 390px, default
  - **Found:** "Filter" uses a funnel icon; "View" uses the horizontal-sliders icon
  - **Expected:** the sliders icon should mean one thing across the app
  - **Reference:** the "Filters" button on / at 390px and 768px uses the same horizontal-sliders icon
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). "Filters" has the funnel icon and "View" the sliders icon on every page. Discover changed to the funnel, so the sliders mean one thing.

- [x] **UI-090 | Medium | Size | Segmented control is taller than the other toolbar controls**
  - **Page:** /workspace (Bids and To-dos tabs)
  - **Element:** Active / Done / Archived control (`[data-slot=toggle-group]`)
  - **Viewport/state:** 1440px and 768px, default
  - **Found:** 40px high (44px at 390px)
  - **Expected:** 32px high
  - **Reference:** the search field, Filter and View buttons on the same row are all 32px
  - **Confidence:** measured
  - **Status:** fixed, [#358](https://github.com/Unilogic-SA/bids/pull/358). 30px, the same as the search field, Filter and View beside it.

- [x] **UI-091 | Medium | Text | Past deadlines still say "Closes"**
  - **Page:** /workspace
  - **Element:** closing date in each row
  - **Viewport/state:** 390px, bids whose deadline has passed
  - **Found:** "Closes 14 Dec, 02:00" on 25 December, next to "Submission deadline passed"
  - **Expected:** past tense for past dates
  - **Reference:** the Notifications panel says "Closed 14 Dec 2026, 02:00 SAST" for the same bid
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). "Closed 13 Dec 2026, 09:20 SAST" once the time has passed.

- [x] **UI-092 | Medium | Behaviour | Archived rows have no way to restore from the row menu**
  - **Page:** /workspace, Archived view
  - **Element:** "More actions" menu on a row
  - **Viewport/state:** 1440px, row menu open
  - **Found:** only "Open bid"
  - **Expected:** "Open bid" and a restore action
  - **Reference:** active rows offer "Open bid" and "Archive"; the bid dialog of an archived bid offers "Restore to workspace" under More actions
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). "Restore to workspace" in the row menu, the same words as in the bid dialog.

- [x] **UI-093 | Medium | Typography | Bid dialog title is larger and bolder than other dialog titles**
  - **Page:** /workspace?bid=… (click any row)
  - **Element:** dialog title (`[data-slot=dialog-title]`)
  - **Viewport/state:** 1440px dialog and 390px drawer
  - **Found:** 18px, weight 600
  - **Expected:** 16px, weight 500
  - **Reference:** "Edit bid statuses", "Give us feedback", "Already submitted this bid?" and the document preview dialog
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). 16px, weight 500, 24px line.

- [x] **UI-094 | Medium | Text | Closing time has three labels**
  - **Page:** /workspace, /workspace?bid=…, /tenders/[id]
  - **Element:** label of the closing date
  - **Viewport/state:** all widths
  - **Found:** "Closing" (table), "Official closing time" (bid dialog), "Closing deadline" (tender page)
  - **Expected:** one label
  - **Reference:** all three show the same date for the same tender
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). "Closing date" in the table, the bid dialog and on tender pages.

- [x] **UI-095 | Medium | Spacing | Gap between label and field is doubled in the submission dialog**
  - **Page:** /workspace?bid=… > Record submission
  - **Element:** "Actual submission time (SAST)" and "Reference or link (optional)" labels
  - **Viewport/state:** 1440px, dialog open
  - **Found:** 12px between label and field
  - **Expected:** 6px
  - **Reference:** all forms in the Settings dialog (Display name, Workspace name, Business name, Client name)
  - **Confidence:** measured
  - **Status:** fixed, [#354](https://github.com/Unilogic-SA/bids/pull/354). 6px, with 16px between the fields.

- [x] **UI-096 | Medium | Typography | Long to-dos are cut off with no ellipsis in the bid dialog**
  - **Page:** /workspace?bid=…
  - **Element:** to-do text field in the To-dos section
  - **Viewport/state:** 1440px, to-do "Collect signed SBD forms from the directors before Friday and scan them"
  - **Found:** text stops at "before Friday" with nothing to show it continues
  - **Expected:** wrapped or ended with an ellipsis
  - **Reference:** the same to-do on /workspace?tab=todos wraps over two lines; long titles elsewhere end with an ellipsis
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). Ends with an ellipsis.

- [x] **UI-097 | Low | Text | Filter button is singular here and plural on Discover**
  - **Page:** /workspace
  - **Element:** "Filter" button in the toolbar
  - **Viewport/state:** all widths
  - **Found:** "Filter"
  - **Expected:** "Filters"
  - **Reference:** "Filters" button on / (mobile) and on collection pages such as /tenders/province/gauteng
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). "Filters" on Bids, To-dos and Quotes.

- [x] **UI-098 | Low | Spacing | Table sits closer to the toolbar on the To-dos tab**
  - **Page:** /workspace compared with /workspace?tab=todos
  - **Element:** gap between the toolbar and the table
  - **Viewport/state:** 1440px, default
  - **Found:** 16px on To-dos
  - **Expected:** 20px
  - **Reference:** Bids tab of the same page; the table jumps 4px when switching tabs
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). 20px on both tabs.

- [x] **UI-099 | Low | Alignment | Row titles sit 1px right of the text below them**
  - **Page:** /workspace (Bids and To-dos tabs)
  - **Element:** tender title button in each row (`tbody button[data-slot=tooltip-trigger] span`)
  - **Viewport/state:** 1440px, 768px and 390px, default
  - **Found:** title text starts at x=333
  - **Expected:** x=332
  - **Reference:** the buyer line and the deadline icon below it start at x=332; the "Tender" column header text also starts at x=332
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). x=332 for the title and the text below it.

- [x] **UI-100 | Low | Text | Closing dates omit the year and weekday used elsewhere**
  - **Page:** /workspace
  - **Element:** "Closing" column
  - **Viewport/state:** 1440px, Active and Archived lists
  - **Found:** "14 Dec, 02:00" and "25 Jan, 11:00"
  - **Expected:** "14 Dec 2026, 02:00 SAST"
  - **Reference:** the bid's own dialog, opened from the same row, and the Notifications panel
  - **Confidence:** measured
  - **Status:** fixed, [#355](https://github.com/Unilogic-SA/bids/pull/355). The Closing column shows "13 Dec 2026, 09:20 SAST", so the tooltip that held the full date is gone.

- [x] **UI-101 | Low | Text | Unassigned state reads "Assign" for bids and "No one" for to-dos**
  - **Page:** /workspace and /workspace?tab=todos
  - **Element:** empty cells in the "Assignee" column
  - **Viewport/state:** 1440px, nothing assigned
  - **Found:** Bids: "Assign" with a user-plus icon. To-dos: "No one" with a plain user icon
  - **Expected:** the same label and icon in both tables
  - **Reference:** both columns are titled "Assignee" and open the same picker
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). "Assign" with the user-plus icon in both tables.

- [x] **UI-102 | Low | Spacing | Dot separators have different gaps within one row**
  - **Page:** /workspace
  - **Element:** buyer line and to-do line under the tender title
  - **Viewport/state:** 1440px, a bid with an open to-do
  - **Found:** "1 open to-do · Next: Tue" has 8px either side of the dot; the buyer line uses a single 12px space
  - **Expected:** the same gap in both lines
  - **Reference:** the two lines sit directly under each other in the first row
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). One space either side of the dot in both lines.

- [x] **UI-103 | Low | Typography | Separator dot can start a new line**
  - **Page:** /workspace
  - **Element:** buyer and reference line, for example "DEPARTMENTOF COMMUNICATIONS AND DIGITAL TECHNOLOGIES · RFPZA2026/05"
  - **Viewport/state:** 1440px and 768px, buyer name that fills the line
  - **Found:** the second line begins with "· RFPZA2026/05"
  - **Expected:** the dot stays at the end of the first line
  - **Reference:** the "Air Traffic and Navigation Services Company Limited ·" row on the same page
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). The dot stays with the buyer's name.

- [x] **UI-104 | Low | Text | To-do count is dropped on mobile but "Next" stays**
  - **Page:** /workspace
  - **Element:** to-do line under the buyer
  - **Viewport/state:** 390px compared with 1440px, a bid with an open to-do
  - **Found:** mobile shows only "Next: Tue"
  - **Expected:** "1 open to-do · Next: Tue"
  - **Reference:** the same row at 768px and 1440px
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). Phones show the count and the next date.

- [x] **UI-105 | Low | Components | Archive item has an icon in one menu and none in the other**
  - **Page:** /workspace
  - **Element:** row "More actions" menu compared with "More actions" inside the bid dialog
  - **Viewport/state:** 1440px, menus open
  - **Found:** row menu: "Archive" without an icon. Dialog menu: "Archive bid" with an archive icon
  - **Expected:** the same label and icon in both menus
  - **Reference:** Account menu, workspace menu and the bid dialog menu all show icons
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). "Archive bid" with the archive icon in both menus. The other row menu items have icons too, as in the Quotes row menu.

- [x] **UI-106 | Low | Spacing | Table column positions shift with the content**
  - **Page:** /workspace
  - **Element:** "Closing" and "Assignee" columns
  - **Viewport/state:** 1440px, Active list compared with Archived list
  - **Found:** "Closing" starts at x=1023 in Active and x=1087 in Archived; "Assignee" starts at x=1209 in Active and x=1238 in Archived. The columns also move within one view when a status label gets longer, for example after changing one bid from "Saved" to "Submitted"
  - **Expected:** the same column positions in every view
  - **Reference:** the Tender column starts at the same position in both views
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). Status 793, Closing date 1001 and Assignee 1177 in Active and Archived at 1440px; To-dos uses the same positions. Set widths apply from 1280px; narrower screens still fit the columns to the content.

- [x] **UI-107 | Low | Typography | Buyer and reference lines in the bid dialog have different line heights**
  - **Page:** /workspace?bid=…
  - **Element:** two grey lines under the bid title
  - **Viewport/state:** 1440px and 390px
  - **Found:** buyer line 19.5px, reference line 16px (both 12px text)
  - **Expected:** the same line height
  - **Reference:** the two lines sit directly under each other
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). 19.5px on both.

- [x] **UI-108 | Low | Alignment | "Show full title" text is indented 1px from the title**
  - **Page:** /workspace?bid=… (bid with a long title)
  - **Element:** "Show full title" button
  - **Viewport/state:** 1440px, default
  - **Found:** button text starts 1px right of the title
  - **Expected:** same left edge as the title (x=408)
  - **Reference:** title, buyer line and section headings in the dialog all start at x=408
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). Same left edge as the title.

- [x] **UI-109 | Low | Typography | Three buttons in the bid dialog use larger text than the other small buttons**
  - **Page:** /workspace?bid=… (a long title for "Show full title"; a bid with a compulsory briefing for "Mark attended" and "Undo")
  - **Element:** "Show full title", "Mark attended", and "Undo" next to the green "Attended" label
  - **Viewport/state:** 1440px, 768px and 390px
  - **Found:** 28px high with 14px text
  - **Expected:** 28px high with 12.8px text
  - **Reference:** every other 28px button in the dialog (Create quote, Add files, Open tender, More actions)
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). 12.8px for all of them.

- [x] **UI-110 | Low | Alignment | Deadline icon sits 3px below its text line in the bid dialog**
  - **Page:** /workspace?bid=… (bid whose deadline has passed)
  - **Element:** clock icon in the "Submission deadline passed" alert
  - **Viewport/state:** 1440px and 390px
  - **Found:** icon centre 11px below the text's top edge
  - **Expected:** 8px, the middle of the 16px line
  - **Reference:** the same icon and message in the table row is centred on its first line
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). Centred on the first line.

- [x] **UI-111 | Low | Text | Recording a submission uses three different wordings**
  - **Page:** /workspace?bid=… (bid whose deadline has passed)
  - **Element:** "Record submission" button, the dialog it opens, and the confirm button
  - **Viewport/state:** all widths
  - **Found:** button "Record submission", dialog title "Already submitted this bid?", confirm button "Mark submitted", toast "Submission recorded"
  - **Expected:** the button label, dialog title and confirm button use the same words
  - **Reference:** "Edit statuses" opens "Edit bid statuses" with "Save statuses"
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). "Record submission" on the button, in the title and to confirm.

- [x] **UI-112 | Low | Icons | Icons in a to-do row have two sizes and two button shapes**
  - **Page:** /workspace?bid=… (bid with a to-do)
  - **Element:** assign, due date and delete buttons at the end of the to-do row
  - **Viewport/state:** 1440px, default
  - **Found:** assign icon 16px in a round button, calendar icon 14px in an 8px-radius button, bin icon 16px in an 8px-radius button
  - **Expected:** 16px icons in 8px-radius buttons
  - **Reference:** the three buttons are all 28 x 28px and sit side by side
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). 16px icons in square buttons with the standard radius.

- [x] **UI-113 | Low | Icons | Assign icon differs between a bid and its to-dos**
  - **Page:** /workspace?bid=…
  - **Element:** assign button of the bid and assign button of a to-do
  - **Viewport/state:** 1440px, nothing assigned
  - **Found:** to-do: plain user icon
  - **Expected:** user-plus icon
  - **Reference:** the bid's Assign button in the same dialog, the table column and the bulk action bar
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). User-plus icon.

- [x] **UI-114 | Low | Behaviour | Adding a to-do confirms inline while other actions use a toast**
  - **Page:** /workspace?bid=…
  - **Element:** "Saved" text under the "Add a to-do" field
  - **Viewport/state:** 1440px, after adding a to-do
  - **Found:** small grey text "Saved" (also the name of a bid status shown in the same dialog)
  - **Expected:** a toast
  - **Reference:** saving a tender ("Saved to Your workspace") and recording a submission ("Submission recorded") both show a toast
  - **Confidence:** measured
  - **Status:** already fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). A toast says "To-do added" since batch 3b.

- [x] **UI-115 | Low | Typography | Closing date wraps onto two lines on tablet**
  - **Page:** /workspace
  - **Element:** "Closing" column
  - **Viewport/state:** 768px, default
  - **Found:** "14 Dec," on one line and "02:00" on the next
  - **Expected:** one line
  - **Reference:** the same column at 1440px, and closing dates on / at 768px
  - **Confidence:** measured
  - **Status:** fixed, [#358](https://github.com/Unilogic-SA/bids/pull/358). One line at 768px.

- [x] **UI-116 | Low | States | "To-dos" tab changes its name while the page loads**
  - **Page:** /workspace
  - **Element:** second tab next to "Bids"
  - **Viewport/state:** 1440px, first half second of loading, and when loading fails
  - **Found:** "My to-dos" until the data arrives, then "To-dos"
  - **Expected:** "To-dos" from the start
  - **Reference:** the loaded page; the change also moves the edge of the tab
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). "To-dos" from the start.

### Calendar (/workspace/calendar)

- [x] **UI-117 | Medium | Responsive | Public holiday name is cut off on tablet**
  - **Page:** /workspace/calendar
  - **Element:** "Day of Reconciliation" label in the 16 December cell
  - **Viewport/state:** 768px, default
  - **Found:** 66px of text in a 53px wide box with hidden overflow, so it is clipped at the cell edge ("Reconciliati") with no ellipsis
  - **Expected:** the full word or an ellipsis
  - **Reference:** "Christmas Day", "Day of Goodwill" and "New Year's Day" fit; tender chips in the same grid end with an ellipsis
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). Wraps, then ends with an ellipsis.

- [x] **UI-118 | Low | Alignment | Page title sits lower than on Bids**
  - **Page:** /workspace/calendar
  - **Element:** "December 2026" heading (`main header h1`)
  - **Viewport/state:** 1440px, 768px and 390px, default
  - **Found:** title starts at y=90 (1440px, 768px) and y=84 (390px)
  - **Expected:** y=88 (1440px, 768px) and y=80 (390px)
  - **Reference:** the h1 on /workspace, same type size (24px desktop, 20px mobile)
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). Same height as on Bids: y=121 at 1440px and y=161 at 390px with the notice bar showing.

- [x] **UI-119 | Low | Size | Month arrows are larger than other icon buttons**
  - **Page:** /workspace/calendar
  - **Element:** "Previous month" and "Next month" buttons
  - **Viewport/state:** 1440px, 768px and 390px
  - **Found:** 36 x 36px
  - **Expected:** 32 x 32px
  - **Reference:** the month arrows in the date picker (Bids > to-do > due date) and the header icon buttons
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). 30 x 30px, the current size of icon buttons (see the compact pass in the log).

- [x] **UI-120 | Low | Text | Weekday names use three letters here and two in the date picker**
  - **Page:** /workspace/calendar and the date picker (/workspace?bid=… > to-do due date)
  - **Element:** weekday header row
  - **Viewport/state:** 1440px
  - **Found:** "Mon Tue Wed" on the page, "Mo Tu We" in the picker
  - **Expected:** one abbreviation style
  - **Reference:** tender rows also use three letters ("Mon, 28 Dec")
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). "Mon Tue Wed" in every date picker.

- [x] **UI-121 | Low | Components | "New to-do" is an outline button here and a blue button on the To-dos tab**
  - **Page:** /workspace/calendar and /workspace?tab=todos
  - **Element:** "New to-do" button
  - **Viewport/state:** 1440px and 390px
  - **Found:** outline, #fafafa background with #d8d8dd border
  - **Expected:** filled primary, #1447e6
  - **Reference:** "New to-do" at the top right of /workspace?tab=todos opens the same dialog
  - **Confidence:** measured
  - **Status:** already fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). To-dos and their button are no longer on the calendar (PR [#357](https://github.com/Unilogic-SA/bids/pull/357)).

- [x] **UI-122 | Low | Typography | Agenda item titles are lighter than titles in other lists**
  - **Page:** /workspace/calendar
  - **Element:** tender and to-do titles in the agenda list
  - **Viewport/state:** 1440px and 390px
  - **Found:** 14px, weight 400
  - **Expected:** 14px, weight 500
  - **Reference:** the same titles on /, /workspace and /workspace?tab=todos
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). Weight 500.

- [x] **UI-123 | Low | Colour | Passed deadlines are blue here and red elsewhere**
  - **Page:** /workspace/calendar?date=2026-12-15
  - **Element:** "Closed" label and dot under past tenders in the agenda
  - **Viewport/state:** 1440px, a past day selected
  - **Found:** #1447e6, the same blue as upcoming "Closing" items
  - **Expected:** red #e7000b
  - **Reference:** passed deadlines in the Bids table, bid dialog and Notifications panel
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). Red "Closed" with a red dot.

- [x] **UI-124 | Low | Size | Checkboxes grow on touch here but not on Bids**
  - **Page:** /workspace/calendar compared with /workspace
  - **Element:** to-do checkbox in the agenda (`main [role=checkbox]`)
  - **Viewport/state:** 390px on a touch device
  - **Found:** 20 x 20px
  - **Expected:** 16 x 16px, or the same touch size on both pages
  - **Reference:** row checkboxes on /workspace stay 16 x 16px at 390px on the same device
  - **Confidence:** measured
  - **Status:** already fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). To-dos and their checkboxes are no longer on the calendar (PR [#357](https://github.com/Unilogic-SA/bids/pull/357)).

### Quotes (/workspace/quotes)

- [x] **UI-125 | Low | Typography | "Bid" badge text is smaller than in other badges**
  - **Page:** /workspace/quotes
  - **Element:** "Bid" badge next to the client name (`tbody [data-slot=badge]`)
  - **Viewport/state:** 1440px and 390px
  - **Found:** 10px, weight 400
  - **Expected:** 12px, weight 500
  - **Reference:** "Open" badge on tender pages, "Archived" on /workspace, "Owner" in Settings (all 20px high like this one)
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). 12px, weight 500.

- [x] **UI-126 | Low | Text | Filter menu has no counts, unlike Bids**
  - **Page:** /workspace/quotes
  - **Element:** status options in the Filter menu
  - **Viewport/state:** 1440px, menu open
  - **Found:** "All statuses", "Draft", "Sent" with no numbers
  - **Expected:** a count at the right of each option
  - **Reference:** Filter menu on /workspace ("All statuses 43", "Saved 43", "Reviewing 0")
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). A count at the right of each status. They load when the menu opens and follow the search.

- [x] **UI-127 | Low | Responsive | One menu item wraps onto two lines**
  - **Page:** /workspace/quotes (row menu) and /workspace/quotes/[id] (More quote actions)
  - **Element:** "Duplicate as a new quote" menu item
  - **Viewport/state:** 1440px, menu open
  - **Found:** 48px high, text on two lines in a 208px wide menu
  - **Expected:** 28px high, one line
  - **Reference:** all other items in the same two menus
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). One line in a 224px menu.

- [x] **UI-128 | Low | Icons | "Open quote" uses the external-link icon for an in-app page**
  - **Page:** /workspace/quotes
  - **Element:** "Open quote" item in the row menu
  - **Viewport/state:** 1440px, menu open
  - **Found:** external-link icon
  - **Expected:** no external-link icon for in-app navigation
  - **Reference:** "Open bid" in the Bids row menu has no icon; "View in workspace" on tender pages uses a right arrow
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). Arrow icon. "Open tender" in the bid dialog had the same fault and changed too.

- [x] **UI-129 | Low | Colour | Dates are grey here and black on Bids**
  - **Page:** /workspace/quotes and /workspace
  - **Element:** "Date" and "Valid until" cells compared with the "Closing" cells
  - **Viewport/state:** 1440px
  - **Found:** #71717b on Quotes
  - **Expected:** #09090b
  - **Reference:** date cells in the Bids table (both 12px)
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). Black. Expired dates stay red.

### Quote editor (/workspace/quotes/[id])

- [x] **UI-130 | High | Components | Line editor opens as a full-width mobile drawer on desktop**
  - **Page:** /workspace/quotes/[id] > Add line, or click a line
  - **Element:** "Line 1" drawer (`[data-slot=drawer-content]`)
  - **Viewport/state:** 1440px, open
  - **Found:** bottom drawer 1440px wide and 666px high, with a drag handle, 1408px wide inputs and a 1408px wide "Done" button
  - **Expected:** a centred dialog or popover on desktop
  - **Reference:** every other desktop editor in the app opens as a centred dialog (New to-do 448px, bid 672px, submission 384px); drawers are used only below 768px (or 1024px for filters)
  - **Confidence:** measured
  - **Status:** fixed, [#353](https://github.com/Unilogic-SA/bids/pull/353). From 768px the line editor is a centred 448px dialog; below 768px it stays a drawer.

- [x] **UI-131 | High | Size | Buttons are cut off in the "Move back to draft" dialog**
  - **Page:** /workspace/quotes/[id] with status Sent or Accepted > "Move back to draft"
  - **Element:** dialog "Move quote … back to draft?" (`[data-slot=dialog-content]`, `[data-slot=dialog-footer]`)
  - **Viewport/state:** 1440px and 768px. At 390px the buttons are stacked and fit
  - **Found:** the content is 433px wide in a 384px dialog. "Move to draft" is cut off at the right edge after "Move to d", the text runs under the edge, and the dialog scrolls sideways
  - **Expected:** all buttons inside the dialog with 16px padding on the right
  - **Reference:** "Mark quote … as sent?" and "Delete quote …?" dialogs, same 384px width, buttons end 16px from the edge
  - **Confidence:** measured
  - **Status:** fixed, [#353](https://github.com/Unilogic-SA/bids/pull/353). The dialog is 448px wide and dialog footers can wrap. All three buttons fit and end 16px from the edge.

- [x] **UI-132 | Medium | Typography | Field labels in the line editor are smaller and grey**
  - **Page:** /workspace/quotes/[id] > line editor
  - **Element:** "Qty", "Unit cost", "Markup", "Unit price" and "Amount" labels
  - **Viewport/state:** 1440px, drawer open
  - **Found:** 12px, weight 400, #71717b
  - **Expected:** 14px, weight 500, #09090b
  - **Reference:** "Client", "Subject", "Date" labels on the same page and labels in all other forms
  - **Confidence:** measured
  - **Status:** fixed, [#362](https://github.com/Unilogic-SA/bids/pull/362). 14px, weight 500, black, 6px above the field.

- [x] **UI-133 | Medium | Components | Two blue primary buttons sit side by side**
  - **Page:** /workspace/quotes/[id]
  - **Element:** "Download PDF" (or "PDF" on mobile) and "Mark as sent" in the header
  - **Viewport/state:** 1440px header and 390px bottom bar
  - **Found:** both filled #1447e6
  - **Expected:** one filled button, the other outline
  - **Reference:** /workspace/quotes pairs outline "Quote settings" with filled "New quote"; every dialog pairs outline "Cancel" with one filled button
  - **Confidence:** measured
  - **Status:** fixed, [#362](https://github.com/Unilogic-SA/bids/pull/362). Both stay blue, by the owner's decision. Same size, spacing and icon style.

- [x] **UI-134 | Medium | Text | "Customer" and "client" are mixed**
  - **Page:** /workspace/quotes/[id]
  - **Element:** "Customer view" button and the card shown in that view
  - **Viewport/state:** all widths
  - **Found:** "Customer view", "What the client sees" and "while you show the customer view" on one screen
  - **Expected:** "client"
  - **Reference:** field labels ("Client", "Client email"), Settings > Clients and the quotes table column "Client and subject"
  - **Confidence:** measured
  - **Status:** fixed, [#362](https://github.com/Unilogic-SA/bids/pull/362). "Client view" and "client" everywhere in the quote screens.

- [x] **UI-135 | Medium | Typography | Linked bid name disappears on mobile**
  - **Page:** /workspace/quotes/[id] (quote linked to a bid)
  - **Element:** "For bid: …" link in the "Client and details" card
  - **Viewport/state:** 390px
  - **Found:** link is 67px wide and shows only "For bid: …"
  - **Expected:** enough of the bid name to recognise it
  - **Reference:** at 1440px it reads "For bid: Q 2026/069 – Service desk update"; "Closes 15 Dec 2026" and "Change" keep their full width
  - **Confidence:** measured
  - **Status:** fixed, [#362](https://github.com/Unilogic-SA/bids/pull/362). The bid has a line of its own on phones: 302px wide, so the reference and the start of the title can be read.

- [x] **UI-136 | Medium | Components | "Move back to draft" dialog has two blue buttons**
  - **Page:** /workspace/quotes/[id] > "Move back to draft"
  - **Element:** "New revision instead" and "Move to draft" (`[data-slot=dialog-footer] button`)
  - **Viewport/state:** 1440px, 768px and 390px
  - **Found:** both filled #1447e6, with icons
  - **Expected:** one filled button without an icon; other choices outline
  - **Reference:** "Mark as sent" and "Delete quote" dialogs, and every other confirmation
  - **Confidence:** measured
  - **Status:** fixed, [#353](https://github.com/Unilogic-SA/bids/pull/353). Icons removed. Both buttons stay blue, per the owner's decision on primary buttons.

- [x] **UI-137 | Low | Text | Amounts in line inputs have no thousands separator**
  - **Page:** /workspace/quotes/[id] > line editor
  - **Element:** "Unit price" input
  - **Viewport/state:** 1440px, unit cost 12500 and markup 20%
  - **Found:** "15000,00"
  - **Expected:** "15 000,00"
  - **Reference:** the same value in the line list ("25 × R 15 000,00") and in the Summary card
  - **Confidence:** measured
  - **Status:** fixed, [#362](https://github.com/Unilogic-SA/bids/pull/362). "15 000,00". Typing still works with or without the space.

- [x] **UI-138 | Low | Typography | "Description" and "Supplier note" buttons use larger text than other small buttons**
  - **Page:** /workspace/quotes/[id] > line editor
  - **Element:** "+ Description" and "+ Supplier note" buttons
  - **Viewport/state:** 1440px, drawer open
  - **Found:** 28px high with 14px text and no side padding
  - **Expected:** 28px high with 12.8px text and 10px side padding
  - **Reference:** Customer view, Download PDF, Pricing and other 28px buttons on the page
  - **Confidence:** measured
  - **Status:** fixed, [#362](https://github.com/Unilogic-SA/bids/pull/362). Same small ghost button as "Save client": 12.8px text, 8px padding.

- [x] **UI-139 | Low | Text | Labels in the client view differ from the editor**
  - **Page:** /workspace/quotes/[id] > Customer view
  - **Element:** labels on the quote sheet
  - **Viewport/state:** 1440px, Customer view on
  - **Found:** "Valid Until", "Quote Number 2", "Quantity", "Price"
  - **Expected:** "Valid until", "Quote 2", "Qty", "Unit price" (one capitalisation and one term per field)
  - **Reference:** the editor's date field, page title and line editor labels
  - **Confidence:** measured
  - **Status:** fixed, [#362](https://github.com/Unilogic-SA/bids/pull/362). "Valid until", "Quote 2", "Qty" and "Unit price". The PDF uses the same words, because the client view shows what the PDF prints.

- [x] **UI-140 | Low | Size | Status tag is a different size from status labels elsewhere**
  - **Page:** /workspace/quotes/[id]
  - **Element:** "Draft" tag under the page title
  - **Viewport/state:** 1440px and 390px
  - **Found:** 24px high, 12px text in #71717b, 6px dot
  - **Expected:** 28px high, 12.8px text in #4a5565, 8px dot
  - **Reference:** the "Draft" status for the same quote on /workspace/quotes and status labels on /workspace
  - **Confidence:** measured
  - **Status:** fixed, [#358](https://github.com/Unilogic-SA/bids/pull/358). All status labels are one size now: 22px, 12px text, 8px dot, #71717b. Smaller than the audit's value because of the compact pass.

- [x] **UI-141 | Low | Typography | "Add VAT" label is smaller than other checkbox labels**
  - **Page:** /workspace/quotes/[id]
  - **Element:** "Add VAT (15%)" label in the Summary card
  - **Viewport/state:** 1440px and 390px
  - **Found:** 12px, weight 500
  - **Expected:** 14px, weight 500
  - **Reference:** "No step-down at tier limits" and "Round selling prices…" checkboxes in Settings > Quotes
  - **Confidence:** measured
  - **Status:** fixed, [#362](https://github.com/Unilogic-SA/bids/pull/362). 14px, weight 500.

- [x] **UI-142 | Low | Text | Address placeholder is worded differently**
  - **Page:** /workspace/quotes/[id]
  - **Element:** "Client address" text area placeholder
  - **Viewport/state:** all widths, empty field
  - **Found:** "One line per row"
  - **Expected:** "One line per row, as it should print"
  - **Reference:** address fields in Settings > Quotes and Settings > Clients
  - **Confidence:** measured
  - **Status:** fixed, [#362](https://github.com/Unilogic-SA/bids/pull/362). "One line per row, as it should print".

- [x] **UI-143 | Low | Spacing | Gap between Date and Valid until is smaller than between other fields**
  - **Page:** /workspace/quotes/[id]
  - **Element:** form fields in "Client and details"
  - **Viewport/state:** 390px
  - **Found:** 12px between "Date" and "Valid until"
  - **Expected:** 16px
  - **Reference:** every other pair of stacked fields in the same card
  - **Confidence:** measured
  - **Status:** already fixed, [#362](https://github.com/Unilogic-SA/bids/pull/362). 16px since batch 2.

- [x] **UI-144 | Low | Spacing | Side column width and gap differ between two-column pages**
  - **Page:** /workspace/quotes/[id], /tenders/[id], /services/tender-drafting
  - **Element:** right column (`aside`, or the request form card)
  - **Viewport/state:** 1440px
  - **Found:** quote editor 320px wide with a 24px gap; tender page 352px with 40px; tender drafting 416px with 48px
  - **Expected:** no clear standard; one side-column width and gap
  - **Reference:** all three pages place a card column to the right of the main content
  - **Confidence:** measured
  - **Status:** fixed, [#362](https://github.com/Unilogic-SA/bids/pull/362). 352px wide with a 24px gap on the quote editor, tender pages, tender drafting and the calendar.

- [x] **UI-145 | Low | Alignment | Lock icon sits 4px above its text line**
  - **Page:** /workspace/quotes/[id] with status Sent or Accepted
  - **Element:** lock icon in the "Sent on …" message (`main [data-slot=alert] svg`)
  - **Viewport/state:** 1440px
  - **Found:** icon centre at y=251, text centre at y=255
  - **Expected:** same centre
  - **Reference:** icons in buttons and list rows are centred on their text
  - **Confidence:** measured
  - **Status:** fixed, [#362](https://github.com/Unilogic-SA/bids/pull/362). Icon centre level with the first line of text at 1440, 768 and 390px.

- [x] **UI-146 | Low | Text | The quote settings link has different names and styles**
  - **Page:** /workspace/quotes, /workspace/quotes/[id], "Mark as sent" dialog, quote menus
  - **Element:** controls that open Settings > Quotes
  - **Viewport/state:** 1440px
  - **Found:** "Quote settings" as an outline button, as a blue button and as underlined text; "Quotes settings" as a blue link
  - **Expected:** "Quote settings" in one style per context
  - **Reference:** the outline button in the header of /workspace/quotes
  - **Confidence:** measured
  - **Status:** fixed, [#362](https://github.com/Unilogic-SA/bids/pull/362). "Quote settings" everywhere: a button in headers, a link inside a sentence, a menu item in menus. The blue button stays blue, by the owner's decision.

- [x] **UI-147 | Low | Text | Quote numbers are capitalised two ways**
  - **Page:** /workspace/quotes/[id] dialogs and messages
  - **Element:** dialog titles, compared with the page title and toasts
  - **Viewport/state:** all widths
  - **Found:** "Mark quote 3 as sent?", "Move quote 3 back to draft?", "Delete quote 3?"
  - **Expected:** "Quote 3"
  - **Reference:** page title and breadcrumb "Quote 3", toast "Quote 3 marked as sent"
  - **Confidence:** measured
  - **Status:** fixed, [#362](https://github.com/Unilogic-SA/bids/pull/362). "Quote 3" in dialog titles, messages and labels.

- [x] **UI-148 | Low | Typography | "Notes" label differs from the other field labels**
  - **Page:** /workspace/quotes/[id]
  - **Element:** "Notes" above the notes field (`main section h3`)
  - **Viewport/state:** all widths
  - **Found:** 14px / 20px line, 8px above the field
  - **Expected:** 14px / 14px line, 6px above the field
  - **Reference:** "Client", "Subject" and "Client address" labels on the same page
  - **Confidence:** measured
  - **Status:** fixed, [#362](https://github.com/Unilogic-SA/bids/pull/362). 14px line, 6px above the field, and now a real label for the field.

- [x] **UI-149 | Low | Spacing | Summary card is further away than the other cards on tablet**
  - **Page:** /workspace/quotes/[id]
  - **Element:** Summary card (`aside[aria-label="Quote summary"]`)
  - **Viewport/state:** 768px
  - **Found:** 24px below the Lines card
  - **Expected:** 16px
  - **Reference:** gap between "Client and details" and "Lines" on the same page
  - **Confidence:** measured
  - **Status:** fixed, [#362](https://github.com/Unilogic-SA/bids/pull/362). 16px.

### Services (/workspace/services, /services, /services/tender-drafting)

- [x] **UI-150 | Medium | Components | There are two different pages called "Services"**
  - **Page:** /workspace/services and /services
  - **Element:** page title and content; sidebar "Services" link; "Services" breadcrumb on /services/tender-drafting
  - **Viewport/state:** all widths
  - **Found:** the sidebar opens /workspace/services, but the breadcrumb and back link on /services/tender-drafting open /services. Both are titled "Services" and show the same card, with different descriptions and different text below it
  - **Expected:** one Services page, or both links going to the same one
  - **Reference:** Bids, Calendar, Quotes and Guides each have one page
  - **Confidence:** measured
  - **Status:** fixed, [#362](https://github.com/Unilogic-SA/bids/pull/362). /services is the one page. Signed-in people see their own requests at the top. /workspace/services redirects to it, and each request keeps its address.

- [x] **UI-151 | Low | Size | The same service card has two widths**
  - **Page:** /workspace/services and /services
  - **Element:** "Tender drafting" card (`a[href="/services/tender-drafting"]`)
  - **Viewport/state:** 1440px
  - **Found:** 576px on /workspace/services, 672px on /services
  - **Expected:** 672px
  - **Reference:** 672px is the width of the header text on /services and of the content on /services/tender-drafting
  - **Confidence:** measured
  - **Status:** fixed, [#362](https://github.com/Unilogic-SA/bids/pull/362). One page, one width: 672px.

- [x] **UI-152 | Low | Icons | Service card icon has a thinner line**
  - **Page:** /workspace/services and /services
  - **Element:** blue document icon in the card (`svg.tabler-icon-file-pencil`)
  - **Viewport/state:** all widths
  - **Found:** stroke width 1.5
  - **Expected:** stroke width 2
  - **Reference:** every other icon, including the ticks and arrow in the same card
  - **Confidence:** measured
  - **Status:** fixed, [#362](https://github.com/Unilogic-SA/bids/pull/362). Stroke width 2. The guide icons had the same fault and changed too.

- [x] **UI-153 | Low | Typography | Card title is bolder than other card titles**
  - **Page:** /workspace/services, /services, /services/tender-drafting
  - **Element:** "Tender drafting" and "Request a draft" card headings
  - **Viewport/state:** all widths
  - **Found:** 16px, weight 600, letter spacing -0.4px
  - **Expected:** 16px, weight 500, normal letter spacing
  - **Reference:** card titles on tender pages, /tenders and in Settings
  - **Confidence:** measured
  - **Status:** fixed, [#362](https://github.com/Unilogic-SA/bids/pull/362). 16px, weight 500, normal letter spacing.

- [x] **UI-154 | Low | Spacing | Request form fields are further apart than in other forms**
  - **Page:** /services/tender-drafting
  - **Element:** fields in the "Request a draft" form (`form[aria-label="Request a draft"]`)
  - **Viewport/state:** all widths
  - **Found:** 20px between fields; helper text 8px below its field
  - **Expected:** 16px between fields; helper text 6px below its field
  - **Reference:** New to-do dialog on /workspace/calendar (16px) and Settings (6px)
  - **Confidence:** measured
  - **Status:** fixed, [#362](https://github.com/Unilogic-SA/bids/pull/362). 16px between fields, 6px above helper text.

- [x] **UI-155 | Low | Size | Submit button is taller than the page's other primary button**
  - **Page:** /services/tender-drafting
  - **Element:** "Request a draft" button at the end of the form (`form[aria-label="Request a draft"] button[type=submit]`)
  - **Viewport/state:** 1440px and 390px
  - **Found:** 36px high
  - **Expected:** 32px high
  - **Reference:** the default button size, including the "Request a draft" link in this page's mobile header (32px)
  - **Confidence:** measured
  - **Status:** fixed, [#362](https://github.com/Unilogic-SA/bids/pull/362). 30px, the current standard button height.

- [x] **UI-156 | Low | Typography | "(optional)" is grey here and black in other forms**
  - **Page:** /services/tender-drafting
  - **Element:** "(optional)" after "Closing date", "Business name" and "Anything else we should know?"
  - **Viewport/state:** all widths
  - **Found:** weight 400, #71717b
  - **Expected:** no clear standard; same style as the label or grey everywhere
  - **Reference:** "Due (optional)" in New to-do and "Reference or link (optional)" in Record submission are weight 500, #09090b
  - **Confidence:** measured
  - **Status:** fixed, [#362](https://github.com/Unilogic-SA/bids/pull/362). Same style as the label, as in the other forms.

- [x] **UI-157 | Low | Text | The same action has two names**
  - **Page:** /guides/csd-registration, /guides/tax-compliance-status-pin, /guides/cidb-registration, /guides/bbbee-sworn-affidavit and /services
  - **Element:** blue button at the end of a guide, and the link in the service card, both to /services/tender-drafting
  - **Viewport/state:** all widths
  - **Found:** "Get your tender drafted" in guides
  - **Expected:** "Request a draft"
  - **Reference:** the card on /services and /workspace/services, and the form title and button on /services/tender-drafting
  - **Confidence:** measured
  - **Status:** fixed, [#362](https://github.com/Unilogic-SA/bids/pull/362). "Request a draft" under guides.

- [x] **UI-158 | Low | Text | Browser tab title does not match the page title**
  - **Page:** /services and /workspace
  - **Element:** `document.title` compared with `h1`
  - **Viewport/state:** all widths
  - **Found:** /services: tab "Tender drafting service", page "Services". /workspace: tab "Workspace", page "Bids"
  - **Expected:** tab "Services" and tab "Bids"
  - **Reference:** /workspace/calendar ("Calendar"), /workspace/services ("Services") and /guides ("Tender preparation guides") match
  - **Confidence:** measured
  - **Status:** fixed, [#362](https://github.com/Unilogic-SA/bids/pull/362). Tabs say "Services" and "Bids".

### Guides (/guides, /guides/[slug])

- [x] **UI-159 | Low | Typography | "Related guides" and "Related collections" headings differ**
  - **Page:** /guides/[slug] and /tenders/province/*, /tenders/industry/*
  - **Element:** heading of the related links list (`nav h2`)
  - **Viewport/state:** all widths
  - **Found:** "Related guides": 14px, weight 600, #09090b. "Related collections": 12px, weight 500, #71717b
  - **Expected:** no clear standard; one style for the same block
  - **Reference:** both head a list of related links at the end of a page
  - **Confidence:** measured
  - **Status:** already fixed, [#362](https://github.com/Unilogic-SA/bids/pull/362). Both are 16px, weight 600 since batch 3a.

- [x] **UI-160 | Low | Size | Guide list is wider than its header text**
  - **Page:** /guides
  - **Element:** white list card (`main ul`)
  - **Viewport/state:** 1440px
  - **Found:** 896px wide under a 672px description
  - **Expected:** 672px, or the full 1136px content width
  - **Reference:** /services and guide articles use 672px; tender lists use 1136px. No other list is 896px wide
  - **Confidence:** measured
  - **Status:** fixed, [#362](https://github.com/Unilogic-SA/bids/pull/362). 672px.

- [x] **UI-161 | Low | Spacing | List rows have more padding than tender rows**
  - **Page:** /guides
  - **Element:** rows in the guide list (`main ul li a`)
  - **Viewport/state:** 1440px
  - **Found:** 16px 20px
  - **Expected:** 14px 16px
  - **Reference:** rows in the tender lists on / and /tenders/buyer/*
  - **Confidence:** measured
  - **Status:** fixed, [#362](https://github.com/Unilogic-SA/bids/pull/362). 12px 16px, the same as tender rows now.

- [x] **UI-162 | Low | Typography | Guide titles in the list are larger than other list titles**
  - **Page:** /guides
  - **Element:** guide titles (`main ul h2`)
  - **Viewport/state:** all widths
  - **Found:** 16px, weight 600
  - **Expected:** 14px, weight 500
  - **Reference:** titles in tender rows; "Related guides" uses 14px, weight 600 for the same guides
  - **Confidence:** measured
  - **Status:** fixed, [#362](https://github.com/Unilogic-SA/bids/pull/362). 14px, weight 500, also under "Related guides".

### Browse tenders (/tenders)

- [x] **UI-163 | Medium | Components | Province rows lose their arrow and switch to two columns on mobile**
  - **Page:** /tenders
  - **Element:** links in "By province" compared with "By industry" and "By buyer" (`[data-slot=item]`)
  - **Viewport/state:** 390px
  - **Found:** provinces: two columns, no arrow. Industries: one column with a 16px arrow
  - **Expected:** the same row layout in every card
  - **Reference:** at 1440px all cards use the same row with an arrow
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). One column with an arrow at 390px, as in the other two cards.

- [x] **UI-164 | Low | Alignment | Button is aligned to the bottom of the header, not the title**
  - **Page:** /tenders
  - **Element:** "Search all tenders" button (`header a[data-slot=button]`)
  - **Viewport/state:** 1440px and 768px
  - **Found:** button spans y=192 to 224, level with the second line of the description
  - **Expected:** level with the title (y=136 to 168)
  - **Reference:** "Browse tenders" on /workspace and "New quote" on /workspace/quotes sit level with the page title
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). Level with the title.

### Collection pages (/tenders/province, /tenders/industry, /tenders/buyer)

- [x] **UI-165 | Low | Text | Open-tender count is worded two ways**
  - **Page:** /tenders/province/*, /tenders/industry/* and /tenders/buyer/*
  - **Element:** count line under the page title
  - **Viewport/state:** all widths
  - **Found:** buyer pages: "Eskom has 242 open tenders, closing soonest first" inside the 24px-line description. Province and industry pages: "370 open tenders, closing soonest first" on its own 20px line
  - **Expected:** no clear standard; one wording and position
  - **Reference:** compare /tenders/buyer/eskom with /tenders/province/gauteng
  - **Confidence:** measured
  - **Status:** fixed, [#361](https://github.com/Unilogic-SA/bids/pull/361). "370 open tenders, closing soonest first." on its own 24px line on province, industry and buyer pages.

### About, Privacy and Terms

- [x] **UI-166 | Low | Size | Text column is wider than the header text**
  - **Page:** /about, /privacy, /terms
  - **Element:** text column (`main > div`)
  - **Viewport/state:** 1440px
  - **Found:** 768px wide under a 672px description
  - **Expected:** 672px
  - **Reference:** guide articles and /services/tender-drafting use 672px for both
  - **Confidence:** measured
  - **Status:** fixed, [#362](https://github.com/Unilogic-SA/bids/pull/362). 672px.

- [x] **UI-167 | Low | Text | Legal pages have different names in links and titles**
  - **Page:** footer, sign-in pages, /privacy, /terms
  - **Element:** links to /privacy and /terms, and the two page titles
  - **Viewport/state:** all widths
  - **Found:** /privacy: "Privacy" (footer), "Privacy Policy" (sign-in pages), "Privacy and analytics" (title). /terms: "Terms" (links), "Using OpenBids" (title)
  - **Expected:** no clear standard; one name per page
  - **Reference:** "About" and "Guides" links lead to titles that contain the same word
  - **Confidence:** measured
  - **Status:** fixed, [#362](https://github.com/Unilogic-SA/bids/pull/362). "Privacy policy" and "Terms" in the footer, on sign-in pages and as page titles.

### Settings dialog

- [x] **UI-168 | Medium | Components | "Upload logo" and "Upload photo" are styled differently**
  - **Page:** Settings dialog > Quotes, and Settings dialog > Profile (Account menu > Quote settings / Account settings)
  - **Element:** "Upload logo" button in "Your business"
  - **Viewport/state:** 1440px and 390px, default
  - **Found:** filled blue primary button (#1447e6) with an upload-arrow icon
  - **Expected:** outline button (background #fafafa, 1px #d8d8dd border) with a photo icon
  - **Reference:** "Upload photo" in Settings > Profile, which does the same job in the same dialog; "Save changes" is already the one primary button of the Quotes tab
  - **Confidence:** measured
  - **Status:** fixed, [#363](https://github.com/Unilogic-SA/bids/pull/363). Same button in both places: photo icon, 30px, "Upload logo" and "Upload photo". Both are blue, because the owner decided that a primary button never becomes an outline one.

- [x] **UI-169 | Medium | Size | Cards in Appearance and Notifications are narrower than in the other tabs**
  - **Page:** Settings dialog > Appearance and Settings dialog > Notifications
  - **Element:** the white section cards in the content area
  - **Viewport/state:** 1440px, default
  - **Found:** 576px wide, leaving a 96px empty strip on the right
  - **Expected:** 672px wide, filling the content area
  - **Reference:** cards in Profile, General, Team, Quotes and Clients all fill the content area (672px)
  - **Confidence:** measured
  - **Status:** fixed, [#363](https://github.com/Unilogic-SA/bids/pull/363). 672px at 1440px.

- [x] **UI-170 | Medium | Spacing | Gap between cards is doubled in Quotes and Notifications**
  - **Page:** Settings dialog > Quotes and Settings dialog > Notifications
  - **Element:** vertical gap between the section cards
  - **Viewport/state:** 1440px, default
  - **Found:** 32px
  - **Expected:** 16px
  - **Reference:** Profile, General, Team and Clients tabs all use 16px
  - **Confidence:** measured
  - **Status:** fixed, [#363](https://github.com/Unilogic-SA/bids/pull/363). 16px in Quote settings and Notifications.

- [x] **UI-171 | Medium | Text | The same settings area has three names**
  - **Page:** Account menu, Settings dialog > Quotes, Settings dialog > Profile and General
  - **Element:** Account menu item, dialog navigation item, and inline links that open this tab
  - **Viewport/state:** all widths
  - **Found:** "Quote settings" in the Account menu, "Quotes" in the dialog, "Quotes settings" in the links inside Profile and General
  - **Expected:** one name for the area
  - **Reference:** compare the three locations listed
  - **Confidence:** measured
  - **Status:** fixed, [#363](https://github.com/Unilogic-SA/bids/pull/363). "Quote settings" in the menu, the dialog and every link.

- [x] **UI-172 | Low | Typography | "Logo" and "Your role" labels are smaller than other field labels**
  - **Page:** Settings dialog > Quotes ("Logo") and Settings dialog > General ("Your role")
  - **Element:** the `span` label above the logo box and above the "Owner" badge
  - **Viewport/state:** 1440px, default
  - **Found:** 12px, weight 500
  - **Expected:** 14px, weight 500
  - **Reference:** "Business name", "Address" and "Workspace name" labels in the same cards
  - **Confidence:** measured
  - **Status:** already fixed, [#363](https://github.com/Unilogic-SA/bids/pull/363). 14px, weight 500 since batch 3b.

- [x] **UI-173 | Low | Typography | Avatar initials are smaller in the Members list**
  - **Page:** Settings dialog > Team
  - **Element:** initials in the 32px member avatar (`ul [data-slot=avatar-fallback]`)
  - **Viewport/state:** 1440px, default
  - **Found:** 11px text
  - **Expected:** 12px text
  - **Reference:** the 32px avatar at the top left of the same dialog and in the Account menu
  - **Confidence:** measured
  - **Status:** fixed, [#363](https://github.com/Unilogic-SA/bids/pull/363). 12px.

- [x] **UI-174 | Low | Typography | Navigation group labels are uppercase, unlike the main sidebar**
  - **Page:** Settings dialog, all tabs
  - **Element:** "ACCOUNT" and "YOUR WORKSPACE" labels in the dialog's left navigation
  - **Viewport/state:** 1440px, default
  - **Found:** uppercase, letter-spacing 0.3px, colour #71717b
  - **Expected:** sentence case, no letter-spacing, colour #09090b at 70%
  - **Reference:** "Find work" and "Workspace" group labels in the main sidebar (12px, weight 500)
  - **Confidence:** measured
  - **Status:** fixed, [#363](https://github.com/Unilogic-SA/bids/pull/363). Sentence case, no letter spacing, black at 70%.

- [x] **UI-175 | Low | Shape and depth | Navigation items have a larger radius than the main sidebar items**
  - **Page:** Settings dialog, all tabs
  - **Element:** buttons in the dialog's left navigation (`[role=dialog] nav button`)
  - **Viewport/state:** 1440px, selected item
  - **Found:** border-radius 10px, side padding 10px plus a 1px border
  - **Expected:** border-radius 8px, side padding 8px
  - **Reference:** main sidebar links (`[data-slot=sidebar-menu-button]`), which share the same 32px height and #f4f4f5 selected fill
  - **Confidence:** measured
  - **Status:** fixed, [#363](https://github.com/Unilogic-SA/bids/pull/363). Same corner radius as the main sidebar links (5.76px in the compact style), 8px side padding, 32px high.

- [x] **UI-176 | Low | Colour | Icons of unselected navigation items are grey here but black in the main sidebar**
  - **Page:** Settings dialog, all tabs
  - **Element:** icons in the dialog's left navigation
  - **Viewport/state:** 1440px, unselected items
  - **Found:** #71717b
  - **Expected:** #09090b
  - **Reference:** icons of unselected main sidebar links (Bids, Calendar, Quotes, Services)
  - **Confidence:** measured
  - **Status:** fixed, [#363](https://github.com/Unilogic-SA/bids/pull/363). Same black as the main sidebar icons.

- [x] **UI-177 | Low | Alignment | Close button is not centred on the tab title**
  - **Page:** Settings dialog, all tabs
  - **Element:** "Close settings" button (`[data-slot=dialog-close]`)
  - **Viewport/state:** 1440px, default
  - **Found:** button centre is 30px from the top of the dialog
  - **Expected:** 32px, the centre of the tab title ("Profile", "Quotes")
  - **Reference:** title line runs from 20px to 44px below the dialog top
  - **Confidence:** measured
  - **Status:** fixed, [#363](https://github.com/Unilogic-SA/bids/pull/363). 32px from the top, level with the title.

- [x] **UI-178 | Low | Text | Team area is "Manage team" in the menus and "Team" in the dialog**
  - **Page:** Account menu, workspace menu, Settings dialog > Team
  - **Element:** "Manage team" menu item and "Team" tab title
  - **Viewport/state:** all widths
  - **Found:** two names for one destination
  - **Expected:** one name
  - **Reference:** "Profile", "Appearance", "General", "Notifications" and "Clients" have a single name
  - **Confidence:** measured
  - **Status:** fixed, [#363](https://github.com/Unilogic-SA/bids/pull/363). "Team" in the menus too.

- [x] **UI-179 | Low | Typography | Helper text under fields has mixed line heights**
  - **Page:** Settings dialog > Quotes and > Notifications
  - **Element:** "Just above a limit, an item never sell…" under the "No step-down at tier limits" checkbox, and the closing note under the Notifications cards
  - **Viewport/state:** 1440px, default
  - **Found:** 12px text with 20px line height
  - **Expected:** 12px text with 16px line height
  - **Reference:** helper text under "Display name", "Email", "Workspace name" and "Days a quote stays valid"
  - **Confidence:** measured
  - **Status:** fixed, [#363](https://github.com/Unilogic-SA/bids/pull/363). 16px line in both places.

- [x] **UI-180 | Low | Typography | Setting descriptions use a 21px line height next to 20px card intros**
  - **Page:** Settings dialog > Notifications and > Appearance
  - **Element:** description under each switch (`[data-slot=field-description]`)
  - **Viewport/state:** 1440px, default
  - **Found:** 14px text with 21px line height
  - **Expected:** 14px text with 20px line height
  - **Reference:** the card intro text directly above it ("When the official source changes a tender you've saved.")
  - **Confidence:** measured
  - **Status:** fixed, [#354](https://github.com/Unilogic-SA/bids/pull/354). 14px text on a 20px line.

- [x] **UI-181 | Low | Icons | Back icon is larger than the close icon in the mobile header**
  - **Page:** Settings dialog, any tab
  - **Element:** "All settings" back button icon (chevron) in the mobile dialog header
  - **Viewport/state:** 390px, default
  - **Found:** 20 x 20px
  - **Expected:** 16 x 16px
  - **Reference:** the close icon in the same header, and header icons on every page
  - **Confidence:** measured
  - **Status:** fixed, [#363](https://github.com/Unilogic-SA/bids/pull/363). 16px.

- [x] **UI-182 | Low | Text | Reminders text names a status that does not exist**
  - **Page:** Settings dialog > Notifications
  - **Element:** "Only for bids in Reviewing, Preparing or Ready." under Reminders
  - **Viewport/state:** all widths
  - **Found:** "Ready"
  - **Expected:** "Ready to submit"
  - **Reference:** status names in the Bids status menu, filter and "Edit bid statuses" dialog
  - **Confidence:** measured
  - **Status:** fixed, [#363](https://github.com/Unilogic-SA/bids/pull/363). "Reviewing, Preparing or Ready to submit".

- [x] **UI-183 | Low | Components | Three confirmation dialogs are built differently from the others**
  - **Page:** Settings > Clients > Remove; Settings > Profile > Remove (photo); /workspace?bid=… > Files > Delete
  - **Element:** "Remove …?" (client), "Remove your photo?" and "Delete [file name]?" dialogs (`[data-slot=dialog-content]`)
  - **Viewport/state:** 1440px
  - **Found:** no close button at the top right; title 16px / 24px line; description 14px / 24px line
  - **Expected:** close button 28px at the top right; title 16px / 16px line; description 14px / 20px line
  - **Reference:** "Permanently delete this bid?", "Delete quote …?" and "Mark quote … as sent?" dialogs, same 384px width
  - **Confidence:** measured
  - **Status:** fixed, [#363](https://github.com/Unilogic-SA/bids/pull/363). Close button, 16px title on a 16px line, text on a 20px line. All seven confirmation dialogs that use this component changed.

- [x] **UI-184 | Low | Shape and depth | Three bordered boxes have a smaller radius than other inner boxes**
  - **Page:** Settings > Quotes, and /workspace?bid=… > Files (with at least one file)
  - **Element:** "Markup tiers" table, 64 x 64px logo preview box, and the file list in the bid dialog
  - **Viewport/state:** 1440px and 390px
  - **Found:** radius 8px
  - **Expected:** radius 10px
  - **Reference:** bordered lists in Settings > General ("Your workspaces"), Team ("Members") and Clients ("Saved clients")
  - **Confidence:** measured
  - **Status:** fixed, [#363](https://github.com/Unilogic-SA/bids/pull/363). Same radius as the bordered lists in Settings. The quote list in a bid and the preview of pasted lines had the same fault and changed too. The bid's file list was measured in the final pass.

- [x] **UI-185 | Low | Alignment | Settings menu cards are wider than the cards inside each tab on mobile**
  - **Page:** Settings, first screen compared with any tab
  - **Element:** grouped menu cards (`nav[aria-label="Settings"] ul`)
  - **Viewport/state:** 390px
  - **Found:** cards from x=12 to x=378
  - **Expected:** x=16 to x=374
  - **Reference:** cards in Profile, General, Team, Quotes and the other tabs; the "Settings" title and avatar also start at x=16
  - **Confidence:** measured
  - **Status:** fixed, [#363](https://github.com/Unilogic-SA/bids/pull/363). x=16 to x=374.

- [x] **UI-186 | Low | Behaviour | Removing a photo asks for confirmation, removing a logo does not**
  - **Page:** Settings > Profile (photo) and Settings > Quotes (logo)
  - **Element:** "Remove" button next to the image
  - **Viewport/state:** 1440px, image uploaded
  - **Found:** the logo disappears from the form at once. The photo opens "Remove your photo?" and is removed only after "Remove photo"
  - **Expected:** no clear standard; the same steps for both images
  - **Reference:** compare the two "Remove" buttons in the same dialog
  - **Confidence:** measured
  - **Status:** fixed, [#363](https://github.com/Unilogic-SA/bids/pull/363). Both ask first. The logo dialog says that the change counts once you save.

- [x] **UI-187 | Low | Text | Replacing an image is called "Change" for photos and "Replace" for logos**
  - **Page:** Settings > Profile and Settings > Quotes
  - **Element:** image button after an upload
  - **Viewport/state:** all widths, image uploaded
  - **Found:** "Change photo" and "Replace logo"
  - **Expected:** no clear standard; one verb for the same action
  - **Reference:** both are called "Upload …" before an image is set
  - **Confidence:** measured
  - **Status:** fixed, [#363](https://github.com/Unilogic-SA/bids/pull/363). "Change photo" and "Change logo".

- [x] **UI-188 | Low | Icons | "Remove" has a bin icon for the photo and none for the logo**
  - **Page:** Settings > Profile and Settings > Quotes
  - **Element:** "Remove" button next to the image
  - **Viewport/state:** 1440px, image uploaded
  - **Found:** logo: text only, 76px wide. Photo: 16px bin icon and text, 98px wide
  - **Expected:** no clear standard; the same button for both
  - **Reference:** both are 32px high with #71717b text and sit right of the upload button
  - **Confidence:** measured
  - **Status:** fixed, [#363](https://github.com/Unilogic-SA/bids/pull/363). Bin icon and text on both.

### Sign-in, sign-up and password reset

- [x] **UI-189 | Low | Text | Google button is worded two ways**
  - **Page:** /sign-in, /sign-up, and the "Save this tender" dialog shown when a signed-out visitor presses Save on a tender
  - **Element:** Google button
  - **Viewport/state:** all widths
  - **Found:** "Sign in with Google" on /sign-in; "Continue with Google" on /sign-up and in the dialog
  - **Expected:** no clear standard; one wording
  - **Reference:** all three buttons start the same Google sign-in
  - **Confidence:** measured
  - **Status:** fixed, [#363](https://github.com/Unilogic-SA/bids/pull/363). "Continue with Google" everywhere.

- [x] **UI-190 | Low | Text | Email field has no placeholder on the reset page**
  - **Page:** /forgot-password
  - **Element:** "Email" field (`input[type=email]`)
  - **Viewport/state:** all widths
  - **Found:** no placeholder and a transparent background
  - **Expected:** placeholder "you@example.com" and a #ffffff background
  - **Reference:** the Email field on /sign-in and /sign-up
  - **Confidence:** measured
  - **Status:** fixed, [#363](https://github.com/Unilogic-SA/bids/pull/363). "you@example.com" on the card colour.

- [x] **UI-191 | Low | Spacing | Mobile side margin is 20px instead of 16px**
  - **Page:** /sign-in, /sign-up, /forgot-password
  - **Element:** page padding (`main`)
  - **Viewport/state:** 390px
  - **Found:** 20px left and right
  - **Expected:** 16px
  - **Reference:** every other page at 390px
  - **Confidence:** measured
  - **Status:** already fixed, [#363](https://github.com/Unilogic-SA/bids/pull/363). 16px since batch 2.

- [x] **UI-192 | Low | Colour | Page background differs from the rest of the app**
  - **Page:** /sign-in, /sign-up, /forgot-password
  - **Element:** page background (`main`)
  - **Viewport/state:** 1440px; clearest in dark mode
  - **Found:** dark #19191b, almost the same as the card (#18181b); light #f6f6f7
  - **Expected:** dark #09090b, light #fafafa
  - **Reference:** every other page, where cards stand out from the background
  - **Confidence:** measured
  - **Status:** already fixed, [#363](https://github.com/Unilogic-SA/bids/pull/363). #fafafa in light and #09090b in dark since batch 2.

- [x] **UI-193 | Low | Typography | Page title keeps its mobile size on desktop**
  - **Page:** /sign-in, /sign-up, /forgot-password
  - **Element:** `h1` ("Welcome back", "Create your account", "Reset your password")
  - **Viewport/state:** 1440px and 768px
  - **Found:** 20px, weight 600, 28px line, letter spacing -0.5px
  - **Expected:** 24px, weight 600, 32px line, letter spacing -0.6px
  - **Reference:** every other page title at 1440px and 768px; all are 20px only at 390px
  - **Confidence:** measured
  - **Status:** already fixed, [#363](https://github.com/Unilogic-SA/bids/pull/363). 24px, 32px line since batch 2.

### Signed-out pages (header, footer and sign-in prompts)

- [x] **UI-194 | Medium | Text | Two workspace pages change their name when signed out**
  - **Page:** /workspace and /workspace/services
  - **Element:** page title of the sign-in prompt
  - **Viewport/state:** all widths, signed out
  - **Found:** "Your bid workspace" and "Your services"
  - **Expected:** "Bids" and "Services"
  - **Reference:** titles of the same pages when signed in; Calendar and Quotes keep their names
  - **Confidence:** measured
  - **Status:** fixed, [#363](https://github.com/Unilogic-SA/bids/pull/363). "Bids". Signed-out visitors to Services see the normal /services page (UI-150).

- [x] **UI-195 | Medium | Components | Main button of the sign-in prompt differs by page**
  - **Page:** /workspace/calendar compared with /workspace, /workspace/quotes and /workspace/services
  - **Element:** buttons under the prompt text
  - **Viewport/state:** all widths, signed out
  - **Found:** Calendar: blue "Create account" and outline "Sign in". The other three: blue "Sign in" and no "Create account"
  - **Expected:** no clear standard for the set of buttons; "Sign in" is the blue button on three of four pages
  - **Reference:** compare the four prompts
  - **Confidence:** measured
  - **Status:** fixed, [#363](https://github.com/Unilogic-SA/bids/pull/363). Blue "Sign in" and outline "Create account" on Bids, Calendar, Quotes and a service request. Bids keeps its "Discover tenders" button after them.

- [x] **UI-196 | Low | Alignment | Sign-in prompts start at different heights**
  - **Page:** /workspace, /workspace/quotes, /workspace/services compared with /workspace/calendar
  - **Element:** page title of the sign-in prompt
  - **Viewport/state:** 1440px, 768px and 390px, signed out
  - **Found:** y=113 at every width
  - **Expected:** y=89 (1440px, 768px) and y=81 (390px)
  - **Reference:** /workspace/calendar, /services and /guides when signed out
  - **Confidence:** measured
  - **Status:** fixed, [#363](https://github.com/Unilogic-SA/bids/pull/363). Same start height as every other page.

- [x] **UI-197 | Low | Typography | Titles on Bids and Quotes keep their desktop size on mobile**
  - **Page:** /workspace and /workspace/quotes
  - **Element:** "Your bid workspace" and "Quotes" titles
  - **Viewport/state:** 390px, signed out
  - **Found:** 24px / 32px line
  - **Expected:** 20px / 28px line
  - **Reference:** "Your services" and "Calendar" prompts, and every other page title at 390px
  - **Confidence:** measured
  - **Status:** fixed, [#363](https://github.com/Unilogic-SA/bids/pull/363). 20px on phones.

- [x] **UI-198 | Low | Typography | Titles on Quotes and Services are not marked up as headings**
  - **Page:** /workspace/quotes and /workspace/services
  - **Element:** page title (`[data-slot=empty-title]`)
  - **Viewport/state:** all widths, signed out
  - **Found:** plain `div`, so the page has no `h1`
  - **Expected:** `h1`
  - **Reference:** "Your bid workspace" and "Calendar" prompts use an `h1` with the same look
  - **Confidence:** measured
  - **Status:** fixed, [#363](https://github.com/Unilogic-SA/bids/pull/363). One `h1` on each.

- [x] **UI-199 | Low | Components | Calendar prompt has an extra heading**
  - **Page:** /workspace/calendar
  - **Element:** "See your closing dates in one place" above the prompt text (`[data-slot=empty-title]`)
  - **Viewport/state:** all widths, signed out
  - **Found:** page title, dividing space, 14px / weight 500 heading, then text
  - **Expected:** page title followed directly by the text
  - **Reference:** /workspace, /workspace/quotes and /workspace/services prompts
  - **Confidence:** measured
  - **Status:** fixed, [#363](https://github.com/Unilogic-SA/bids/pull/363). Title, then text.

- [x] **UI-200 | Low | Spacing | Gap above the buttons is larger on Services**
  - **Page:** /workspace/services
  - **Element:** space between the prompt text and the buttons
  - **Viewport/state:** 1440px, signed out
  - **Found:** 16px
  - **Expected:** 12px
  - **Reference:** /workspace, /workspace/quotes and /workspace/calendar prompts
  - **Confidence:** measured
  - **Status:** fixed, [#363](https://github.com/Unilogic-SA/bids/pull/363). 12px.

- [x] **UI-201 | Low | Typography | Prompt text on Calendar has a different line height**
  - **Page:** /workspace/calendar
  - **Element:** prompt text (`[data-slot=empty-description]`)
  - **Viewport/state:** 1440px, signed out
  - **Found:** 14px / 22.8px line
  - **Expected:** 14px / 24px line
  - **Reference:** the other three sign-in prompts and page descriptions across the app
  - **Confidence:** measured
  - **Status:** fixed, [#363](https://github.com/Unilogic-SA/bids/pull/363). 24px line.

- [x] **UI-202 | Low | Icons | Footer sections use a typed "+" where the rest of the app uses icons**
  - **Page:** footer of every public page
  - **Element:** "Provinces", "Buyers" and "Guides" rows (`footer details summary`)
  - **Viewport/state:** 390px, signed out
  - **Found:** text character "+", 14px, weight 500, that rotates when open
  - **Expected:** an icon from the app’s icon set (Tabler), 16px, stroke width 2
  - **Reference:** plus and chevron icons in every other button, menu and list
  - **Confidence:** measured
  - **Status:** fixed, [#358](https://github.com/Unilogic-SA/bids/pull/358). Tabler plus icon, 16px.

- [x] **UI-203 | Low | Components | Email field in "Save this tender" has no visible label**
  - **Page:** /tenders/[id] > Save
  - **Element:** email field in the dialog
  - **Viewport/state:** 1440px and 390px, signed out
  - **Found:** placeholder only
  - **Expected:** "Email" label above the field, 14px, weight 500
  - **Reference:** the same field on /sign-in, /sign-up and /forgot-password
  - **Confidence:** measured
  - **Status:** fixed, [#363](https://github.com/Unilogic-SA/bids/pull/363). "Email", 14px, weight 500.

- [x] **UI-204 | Low | Text | Email placeholder differs between the save dialog and sign-in**
  - **Page:** /tenders/[id] > Save compared with /sign-in and /sign-up
  - **Element:** email field placeholder
  - **Viewport/state:** all widths, signed out
  - **Found:** "you@company.co.za"
  - **Expected:** "you@example.com"
  - **Reference:** /sign-in and /sign-up
  - **Confidence:** measured
  - **Status:** fixed, [#363](https://github.com/Unilogic-SA/bids/pull/363). "you@example.com".

### Error pages (404)

- [x] **UI-205 | High | Components | Invalid tender links open an unstyled page**
  - **Page:** any malformed tender address, for example /tenders/abc
  - **Element:** whole page ("Tender not found", "This tender link is not valid.", "Browse open tenders")
  - **Viewport/state:** all widths
  - **Found:** browser default styling: Times 32px bold heading, blue #0000ee underlined link, 8px page margin, no header, sidebar or footer
  - **Expected:** the styled "Tender not found" page: Inter 24px/600 title, header, sidebar, search and "Popular pages"
  - **Reference:** /tenders/ocds-9t57fa-000001 (valid format, no such tender)
  - **Confidence:** measured
  - **Status:** fixed, [#353](https://github.com/Unilogic-SA/bids/pull/353). The Worker now answers malformed tender links with the app's own "Tender not found" page, rendered once per deployment and shared. Checked in a local Worker build.

- [x] **UI-206 | Low | Text | Missing tenders and quotes keep the wrong browser tab title**
  - **Page:** /tenders/ocds-9t57fa-000001 and /workspace/quotes/nope
  - **Element:** `document.title`
  - **Viewport/state:** all widths
  - **Found:** "OpenBids - South African public tenders" (tender) and "Quote | OpenBids" (quote)
  - **Expected:** "Tender not found | OpenBids" and "Page not found | OpenBids"
  - **Reference:** all other missing pages use "Page not found | OpenBids"
  - **Confidence:** measured
  - **Status:** fixed, [#358](https://github.com/Unilogic-SA/bids/pull/358). "Tender not found" and "Page not found".

- [x] **UI-207 | Low | Alignment | Page title sits 24px lower than on other pages without a breadcrumb**
  - **Page:** any unknown address, /tenders/ocds-9t57fa-000001, /workspace/quotes/nope
  - **Element:** `h1` ("Page not found", "Tender not found")
  - **Viewport/state:** 1440px, 768px and 390px, signed in
  - **Found:** y=112 (1440px, 768px) and y=104 (390px)
  - **Expected:** y=88 (1440px, 768px) and y=80 (390px)
  - **Reference:** /workspace, /workspace/quotes, /services and /guides, which also have no breadcrumb
  - **Confidence:** measured
  - **Status:** fixed, [#358](https://github.com/Unilogic-SA/bids/pull/358). y=80 at every width, the new position of all page titles. The small "404" line above the title is gone.

## 5. Coverage

D = 1440px with a mouse. T = 768px with touch emulation. M = 390px with touch emulation. Nothing scrolls sideways at any of the three widths on any page checked.

### Checked: shell and shared parts

- [x] Header, sidebar expanded (D) and collapsed (D, T), mobile bottom bar (M)
- [x] Workspace menu and Account menu (D, T, M)
- [x] Notifications: popover (D, T), drawer (M)
- [x] Header search (D, T), mobile search (M), ⌘K shortcut (D)
- [x] Feedback dialog, not submitted (D, T, M)
- [x] Cookie banner (D, T, M)
- [x] Settings dialog, all 7 tabs: Profile, Appearance, General, Team, Notifications, Quotes, Clients (D, T, M). T was checked for layout and overflow only. Photo and logo upload, replace and remove (D)

### Checked: pages

- [x] Discover `/` (D, T, M): default, filtered, empty, sorted, paginated, Filters and Sort drawers
- [x] Tender detail `/tenders/[id]`, 12 records. D, T and M: ocds-9t57fa-179563, -182761, -181469, -178822, -178792, -179030 (closed). D only: -182053 (closing today), -151544. D and M: -180017 (25 documents). M only: -182788. Also a missing record. Document preview and save flow (D)
- [x] Bids `/workspace` (D, T, M): Active, Done and Archived views, To-dos tab, filters, menus, bid dialog and drawer, record submission, archive and undo, delete confirmation, briefing marked attended and undone, file upload, rename and delete
- [x] New to-do dialog with its error state (D, T, M)
- [x] Calendar `/workspace/calendar` (D, T, M): month grid, agenda, date picker
- [x] Quotes list `/workspace/quotes` (D, T, M): search, filter, sort, row menus
- [x] Quote editor `/workspace/quotes/[id]` (D, T, M): new quote, Draft, Sent, Accepted; Declined and New revision (D only); line editor, customer view, move back to draft, delete
- [x] Services `/workspace/services`, `/services`, `/services/tender-drafting` (D, T, M), with the form's error state
- [x] Guides `/guides` (D, T, M) and all 9 guide articles (D), five more at T and M; Share and Copy link
- [x] Browse tenders `/tenders` (D, T, M)
- [x] Collection pages: province, industry and buyer (D, T, M), five records of each at D, six records at T and M
- [x] Buyers A to Z `/tenders/buyers` (D, T, M)
- [x] About, Privacy, Terms (D, T, M)
- [x] Sign-in, sign-up and forgot password, opened while signed in: layout and default state (D, T, M)
- [x] Error pages: unknown page, missing tender, malformed tender link, missing quote (D, T, M)

### Checked: signed-out views

- [x] Header, mobile menu, full footer with its expandable sections (D, T, M)
- [x] Public pages: /, /tenders, tender detail, province, industry, buyer, buyers A to Z, services, tender drafting, guides, guide article, About, Privacy, Terms, 404 (D; main templates at T and M)
- [x] Sign-in prompts on /workspace, /workspace/calendar, /workspace/quotes, /workspace/services (D, T, M)
- [x] "Save this tender" dialog, not submitted (D, M)
- [x] Dark theme contrast on /, tender detail and calendar (D)

### Checked: states and themes

- [x] Hover, keyboard focus, selected, disabled, loading, empty, error and success states (mainly D)
- [x] Failed requests, forced in the browser: adding a to-do, briefing attendance, quote status, quote editor, Settings save, and loading Bids, Quotes and Calendar (D)
- [x] Dark theme: contrast scan of the main pages at D, T and M, plus dialogs and menus
- [x] Second pass: items from the earlier rounds were measured again, and later items were measured in the final round. One item that could not be reproduced was removed ("More actions" spacing in the bid dialog), and two visual estimates were replaced with measurements
- [x] Seen once and not repeatable in the second pass: the "Closing in 34 minutes" label on Discover, because it only shows in the last hour before a tender closes

## Progress log
- **Batch 1** ([#353](https://github.com/Unilogic-SA/bids/pull/353)): UI-001, 051, 130, 131, 136, 205.
  - Decision: "Discover" stays as the visible label in the phone tab bar only (UI-001).
  - Extra: the error page and the workspace invitation page also linked to `/` as "Browse tenders"; both renamed.
  - Extra: missing tenders now have the browser tab title "Tender not found" (the tender half of UI-206).
- **Batch 2** ([#354](https://github.com/Unilogic-SA/bids/pull/354)): UI-005, 006, 007, 008, 013, 014, 020, 021, 022, 024, 025, 026, 027, 028, 035, 038, 041, 042, 043, 044, 045, 046, 048, 049, 056, 057, 075, 095, 180.
  - Decision: menu items are 28px, the height used by most menus, and 40px on touch screens (UI-005).
  - Decision: "Retry account", "Retry save status" and "Retry account setup" are all just "Retry" (UI-048).
  - Extra: To-dos rows, the bid file and to-do lists, and Settings had the same hover, retry and message differences; fixed with them.
  - Extra: Bids, Quotes and To-dos lists are cards on phones too, like every other list.
- **Batch 3a** ([#355](https://github.com/Unilogic-SA/bids/pull/355)): UI-003, 010, 011, 015, 019, 029, 030, 031, 032, 033, 034, 036, 037, 039, 040, 047, 050, 064, 100.
  - Decision: section headings are 16px/600, and article headings 20px/600, each the most used of the styles found (UI-010).
  - Decision: long-form text is 16px/28px, the size used by the guides (UI-030).
  - Decision: "could not" and "Try again" are used in messages, as most messages already did; the button says "Retry" (UI-047).
  - Decision: page headers have no line under them, as on most page types (UI-031).
  - Extra: due dates, notification dates, service dates and customer emails used further date formats; all share the one format now. Calendar day headings keep their weekday.
  - Extra: the 404 page had 40px around its content and a 14px section heading; both match now.
  - Extra: links inside alerts, form notes, empty states and dialogs use the shared link style. Buttons in alerts are no longer underlined.
Batch 3b, PR [#358](https://github.com/Unilogic-SA/bids/pull/358): UI-012, 016, 017, 018, 023.
  - Decision (UI-012, no clear standard): full lists use the pattern used most, left-aligned text with a small button and no card; sections use one grey line. The next step in an empty list is a primary button, "Clear filters" stays outline.
  - Decision (UI-023, no clear standard): actions show an error toast; forms and confirmation dialogs show a 14px message beside their button.
  - Extra: wrong values in Settings > Quotes show under the exact field instead of in the footer; "Couldn’t" messages for to-dos and files became "could not be"; quotes, to-dos and files that fail to load in a bid use the shared load error with Retry; "Retry account setup" is "Retry"; the "Logo" and "Your role" labels are 14px like other labels.
Batch 4 and compact pass, PR [#358](https://github.com/Unilogic-SA/bids/pull/358): UI-002, 004, 009, 052, 053, 054, 055, 058, 059, 060, 061, 062, 063, 090, 115, 140, 202, 206, 207.
  - Owner's decision, 26 December: the app must be slightly more compact and less round. This replaces the matching values in the baseline table: buttons and fields 30px (was 32), small buttons 26px (was 28), status labels 22px (was 28), control corners 7px and 6px (were 10 and 8), cards, dialogs and sheets 10px (was 12), list rows 12px above and below (was 14), page content 24px from the header and from its title at every width (was 32 and 40). The sizes are tokens in `globals.css`.
  - Audit values given in the old sizes are read as "the same as its neighbours" from here on.
  - Setup prompts, warnings and load errors, made larger in batch 2, went from 16px to 12px above and below.
  - Decision (UI-002, no clear standard): search icons sit on the left, as in most search fields.
  - Extra: the tap area around small buttons on touch screens grew, so smaller buttons are not harder to tap.
  - Regression fixed: after batch 2 made phone buttons the same size as on desktop, the unread count sat on top of the notification bell on phones. It now sits at the bell's corner at every width.
Batch 5, PR [#361](https://github.com/Unilogic-SA/bids/pull/361): UI-065 to 074, 076 to 088, 163, 164, 165.
  - Decision (UI-086, 094): "Closing date" is the one label. It was already the most used, in notifications, Settings and the service form.
  - Decision (UI-084): the kind of briefing is always in a badge, never in the title.
  - Correction to UI-075: five tender card titles still had a 22px line after batch 2. They are 24px now, the same as "Documents".
  - Extra: "Briefing — ended" is now "Briefing (ended)". The document preview, buyer names in Bids, Calendar, Quotes and Services follow the same rules.
Batch 6, PR [#361](https://github.com/Unilogic-SA/bids/pull/361) (with batch 5): UI-089, 091 to 094, 096 to 099, 101 to 114, 116 to 129.
  - Decision (UI-089): the funnel is "Filters" and the sliders are "View", because two of the three toolbars already used them so.
  - Extra: at 768px the Bids table was wider than its card and hid the row menu. The "Archived" badge now sits under the status there and "Assign" is an icon, as on phones.
Batches 7 and 8, PR [#362](https://github.com/Unilogic-SA/bids/pull/362): UI-132 to 135, 137 to 139, 141 to 162, 166, 167.
  - Decision (UI-144): 352px and 24px. Most pages with a side column already had one or both of these values.
  - Decision (UI-156): "(optional)" looks like the rest of the label, as in most forms.
  - Decision (UI-167): "Privacy policy", because the sign-in text people agree to already says so.
  - Extra: "Reset" next to a line's markup was larger than the text beside it.
Batches 9 and 10, PR [#363](https://github.com/Unilogic-SA/bids/pull/363): UI-168 to 179, 181 to 201, 203, 204.
  - Decision (UI-178): "Team", because it is a section of Settings like the others.
  - Decision (UI-186): both ask first, as every other removal in the app does.
  - Decision (UI-187): "Change", the shorter word.
  - Decision (UI-189): "Continue with Google", used by two of the three buttons, and right for new and existing accounts.
  - Decision (UI-195): "Discover tenders" stays on the signed-out Bids page, because no call-to-action button may be removed.
  - Extra: "Try again" buttons in the team list, the to-do dialog, service messages and service requests now say "Retry" (UI-048).
  - Extra: "Closing deadlines" in Notifications is now "Closing dates" (UI-086).
  - Extra: Bids and Quotes keep their page title when the account could not be loaded, as Calendar did.
Final pass, PR [#364](https://github.com/Unilogic-SA/bids/pull/364): every page type swept again for sizes, positions, wording and dates. Locally at 1440 and 768px in light and 390px in dark, signed in and signed out; on the live site at 1440px in light and 390px in dark, signed out. No item had come back.
  - Extra: the service conversation page now follows UI-075, UI-080, UI-144 and UI-193: 24px title, 16px card titles, 352px side column, and its breadcrumb and title start where they do on other pages.
  - Extra: titles on the invitation pages are 24px from tablet up (UI-193), and the invite field shows "colleague@example.com" (UI-204).
  - Not seen in a browser: customer emails (their dates changed with UI-003) and the invitation page of a valid invitation.
After the audit, the owner's decision of 27 December: the button beside the "Add a to-do" field in a bid shows only a plus sign, still named "Add to-do" for screen readers and on hover.

### Unrelated bugs noticed, not changed
- Fixed afterwards: `service-space-database.test.ts` ("long conversations come in pages") failed now and then, because messages stored in the same instant as the page edge were left out. The test database counts in milliseconds; the live one counts in microseconds, so this was very unlikely in the app.
- Fixed afterwards: /privacy said OpenBids is hosted on Vercel. It runs on Cloudflare.
- The site notice, which is stored in the database, has a straight apostrophe in "We're". It can be retyped in the admin portal.
