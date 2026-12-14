# UI overhaul progress

Read `UI_OVERHAUL.md` and this file first after any context reset.

Shipped to `main` in #289–#292 (see below). Local app: `npm run dev` on http://localhost:3000 (see the
spec for `.env.local`). Screenshots are taken with a headless Chrome script at
390, 768 and 1440px; `design/before/report.json` and `design/after/report.json`
hold status, final URL, horizontal overflow and console errors per shot.

## Status by step

| Step | State |
| --- | --- |
| 1. Audit | Public, signed-out and signed-in routes done (signed-in checked live). Admin routes **blocked**: they need the owner's password and authenticator code. |
| 2. Foundation | Done. Preset `b1YnRGtWS` applied (radix-nova, zinc, blue, bold menu accent). Restored: phone-sheet dialogs, toast click-through, drawer hand-off, pagination spinners, toaster placement, self-hosted Inter, hydration-safe `useIsMobile`. |
| 3. System | Done. `DESIGN.md` rewritten. Shared shell (`PageHeader`, `PAGE_CONTAINER`, app shell, auth shell) already existed and is kept. |
| 4. Screens | Public journeys done: card surfaces unified to the Card ring style, section titles unified, long tender titles clamped, hardcoded greys tokenised. Signed-in screens checked live at three widths and fixed for tablet and phone (#290–#292). |
| 5. Stress test | Done for public and signed-in pages (see the tables). Not run: anything that writes production data, and admin. |
| 6. Independent review | See below. |

## Routes (public and signed-out)

All checked at 390, 768, 1440. Shots: `design/before/<name>-<width>.jpg`,
`design/after/<name>-<width>.jpg`. No horizontal overflow at any width.

| Route | Name | Result |
| --- | --- | --- |
| / | home | pass |
| /tenders | tenders | pass |
| /tenders/[ocid] | tender-detail | pass (long title clamped) |
| /tenders/buyers | buyers | pass |
| /tenders/buyer/[slug] | buyer | pass |
| /tenders/province/[slug] | province | pass |
| /tenders/industry/[slug] | industry | pass |
| /services | services | pass |
| /services/[slug] | service | pass |
| /guides | guides | pass |
| /guides/[slug] | guide | pass |
| /about, /privacy, /terms | about, privacy, terms | pass |
| /sign-in, /sign-up, /forgot-password | sign-in, sign-up, forgot-password | pass |
| /account/update-password (signed out) | update-password | pass, redirects to sign-in |
| /admin/login | admin-login | pass |
| /workspace (signed out) | workspace-signed-out | pass, sign-in prompt with next step |
| /invitations/[bad id] | invitation-bad | pass, explains and offers a way on |
| /tenders/[missing] | tender-missing | pass visually; returns HTTP 200 (soft 404), logged below |
| /unknown | not-found | pass, 404 with search and links |

## Shipped and tested live (owner's instruction: "ship and test live")

| PR | What | Deploy |
| --- | --- | --- |
| #289 | Preset, surfaces, auth screens, review fixes, buyers A–Z card, 404 card list and footer, input touch areas | success |
| #290 | Tablet: sidebar starts collapsed below 1024px, trail actions wrap, quote dates stack | success |
| #291 | Quotes list keeps Total in view on tablets; quote details padding on phones (bug since #256) | success |
| #292 | Quote dates stack until each has room on phones | success |

Each PR passed the required `Quality` check (lint, types, tests, build on Linux)
before merging. One automated Codex review thread (input touch area) was fixed
and resolved.

## Signed-in routes (checked live on openbid.co.za, owner's account, look only)

Shots: `design/after/signed-in/<name>-<width>.jpg`; before shots in
`design/before/signed-in/`. Phone shots are 375px (the pane's mobile preset).
No data was changed: pages were opened, dialogs opened and closed with Esc.

| Route | 1440 | 768 | 375 |
| --- | --- | --- | --- |
| /workspace (bids) | pass | pass after #290 (table fits, toolbar no longer clipped) | pass |
| /workspace/quotes | pass | pass after #291 (Total visible) | pass |
| /workspace/quotes/[id] | pass | pass after #290 (dates no longer overlap the icon) | pass after #291/#292 (padding, dates inside the card, measured) |
| /workspace/quotes/settings (settings dialog) | pass | pass | pass (full-screen sheet) |
| /tenders/[ocid] signed in | pass | pass after #290 (trail no longer under the actions) | pass |

Console (corrected 13 December 2026): an earlier version of this file said fresh
loads had no errors. That was wrong. The first /workspace load after a deploy
logged a refused stylesheet from the previous build, and Discover logged React
error #418 whenever its cached copy was old enough for a countdown to have
changed. Both causes are fixed in the follow-up round below.

**Not checked:** /admin and its sub-routes (need the admin password and
authenticator code, which only the owner can enter), a valid invitation link, and
anything that writes data (marking a quote sent, PDF download, saving settings).

## Open issues and logged logic changes (need the owner)

- `/tenders/<missing id>` renders the not-found page with HTTP 200. Returning 404
  is a routing change, not UI, so it is logged rather than changed.
- 4 unit tests fail on Windows only (CRLF and path separators); untouched `main`
  fails the same 4 here. CI on Linux is unaffected.
- The dev-only PostHog notice is now a warning, not a console error, when no token
  is set locally.
- Deploy skew: a tab opened before a deploy requests old `/_next/static` files
  that no longer exist (404, then "refused to execute" errors) until it reloads.
  Fixing it is deployment work (keep old assets for a while, or reload on a
  failed chunk), outside this UI pass.
- Privacy page says the app is hosted on Vercel; it runs on Cloudflare. Legal
  copy, left for the owner.

## Update: second pass

### Stress tests (`design/stress/results.json`, screenshots alongside)

| Check | 390 | 768 | 1440 |
| --- | --- | --- | --- |
| Sign-in empty / invalid email | pass | pass | pass |
| Sign-up empty | pass | pass | pass |
| Forgot password empty | pass | pass | pass |
| Service request empty / 300-char name + bad phone | pass (inline errors) | pass | pass |
| Search: no results, 500 chars, special characters | pass | n/a | pass |
| Page out of range, bogus params | pass | n/a | pass |
| Phone menu opens and closes on Esc | pass | n/a | n/a |
| Phone filter drawer | pass | n/a | n/a |
| Phone tap targets | pass (search button has a 40px hit area; all buttons gain a 4px hit area on touch) | n/a | n/a |
| Keyboard Tab focus ring on every stop (home) | n/a | n/a | pass |
| Browser back / forward list → detail | n/a | n/a | pass (verified by hand in the browser pane; the headless check misfired) |
| Refresh on detail | n/a | n/a | pass |
| Slow network navigation shows a loading state | pass | n/a | n/a |
| Dark mode | n/a | n/a | pass: the app stays light unless the person picks dark in Appearance settings |
| Document row stays inside its card | pass | n/a | pass |
| Double submit | pass by code: every auth and service submit button is disabled while pending |  |  |
| Signed-in pages and navigation | pass (live, see above) | pass | pass |
| Expired session, failed requests, actions that write data | not run: would need a forced sign-out or changes to production data |  |  |

### Signed-in screens

Checked live after shipping; see "Signed-in routes" above.

### Independent review (fresh subagent, 23 findings)

| # | Finding | Outcome |
| --- | --- | --- |
| 1 | Auth screens are three different designs | fixed: forgot-password and update-password use AuthShell and lose the site header; admin login shares AUTH_CONTROLS |
| 2 | Native browser validation on auth forms vs inline errors elsewhere | open: needs the server actions to return per-field errors (logic change) |
| 3 | Phone controls under 40px | fixed by a touch-only 4px hit area on every Button and a 40px area on the search button; visual sizes kept to the preset |
| 4 | Two primaries on the service page | fixed: header jump button is outline |
| 5 | Competing primaries (Clear filters beside Apply; workspace signed-out) | fixed Clear filters; workspace signed-out keeps Sign in as its one page action (header buttons are chrome) |
| 6 | Document row spills out of the card | fixed and measured |
| 7 | Listing pages hand-build headers with a bottom border | kept: the band is the listing pattern; folding it into PageHeader is a refactor with no visible gain |
| 8 | Phone shows "← Parent" instead of the full trail | kept on purpose; DESIGN.md updated to say so |
| 9 | Section heading sizes differ in articles | partly fixed (card and section titles unified); article prose headings left |
| 10 | Buyers A–Z as 26 cards | fixed: one card with letter rows |
| 11 | Error pages use three patterns; signed-out workspace had no h1 | h1 fixed; 404s share one panel; the invitation and workspace prompts keep Empty, which fits their purpose |
| 12 | Footer missing on 404 / workspace / forgot-password; 404 links look like text | fixed: 404 pages have the footer and a card list of destinations; forgot-password is an auth screen; the workspace uses the app shell, which has no footer by design |
| 13 | Missing tender/buyer/province returns HTTP 200; 404 tab title | 404 title fixed; status code is routing logic, logged for the owner |
| 14 | Phone tender detail puts Documents last | kept: a "Go to Documents" button sits at the top on phones; reordering is a product decision for the owner |
| 15 | "Sort By" casing, Apply shows a search icon | fixed |
| 16 | Phone menu is a dropdown, not a Sheet | kept: signed-in phones use the tab bar; the public dropdown works (open, Esc, tap targets tested). A Sheet is a redesign for the owner to choose |
| 17 | Buyer pages lack the collection layout | kept: buyer pages are a different data shape (one publisher); left for a later pass |
| 18 | Province tiles drop their arrow on phones | kept on purpose: compact tiles hide the arrow below `sm` to fit two columns; the whole tile is the link |
| 19 | Primary buttons in several heights | partly: auth forms unified at 40px |
| 20 | Dark-mode band on tender header | fixed: header sits on the page background |
| 21 | Single-document preview shows a picker | fixed: picker and list hidden for one document |
| 22 | Count and "All times SAST" wrap on phone | fixed: the count only takes its own row when filter chips follow |
| 23 | Privacy page says Vercel hosts the app | logged for the owner: legal copy |

## Follow-up round: typing on phones and speed (13 December 2026)

No features changed. What was found and fixed:

- **The whole page was rebuilt shortly after every load.** The account's first
  answer changed a React key around the app. An open drawer closed, typed text was
  lost and the keyboard dropped. Now only a change of account starts afresh.
- **Cached pages were rebuilt when a countdown had moved on** ("Closing in 5
  hours"). Rows now hydrate with the server's time, then update.
- **Drawers and the keyboard.** Vaul's input handling is off. `KeyboardInset`
  places every phone sheet above the keyboard and scrolls the field into view. The
  fields of a quote line scroll again instead of sliding under the buttons.
- **First load.** Inter is split so most visitors download 56 KB of fonts, not
  219 KB. PostHog and Supabase load as their own files. Unused Radix parts are gone.
- **Return visits.** Hashed build files are cached for a year, and browsers always
  check a cached page, so none can show a deploy whose styles are gone.

Tested with simulated Android and iOS keyboards, faked account answers and a
throttled phone profile in Chrome. **Not tested on a physical phone.**

Measured on openbid.co.za before and after #295 (headless Chrome; phone profile
with a 4x slower CPU and 1.6 Mbps, median of 3 loads):

| Page | Main content shown (LCP) | Downloaded |
| --- | --- | --- |
| Discover, phone | 6.1 s to 1.2 s | 1000 KB to 798 KB |
| Tender, phone | 6.1 s to 1.2 s | 1027 KB to 876 KB |
| Sign in, phone | 1.3 s to 1.1 s | 1038 KB to 836 KB |
| Discover, desktop | 0.48 s to 0.36 s | 1038 KB to 877 KB |
| Tender, desktop | 1.2 s to 0.36 s | 1130 KB to 979 KB |

A follow-up fixed one more case: when the first account request failed and a retry
worked, the page still started over.

Returning to a workspace tab fires two browser events, and each one reloaded the
to-dos and the team. `onReturn` (`src/lib/on-return.ts`) counts them as one return:
four server actions instead of six, so a tap right after coming back waits less.

Signed-in refreshes that sometimes failed with a 503: see "Failed reads" below.

Last pass of the round:

- **Every page opened with Discover's placeholder**, a list of tenders, because
  `src/app/loading.tsx` covered the whole app. It now belongs to Discover
  (`src/app/(discover)`) and the tender list pages. Guides, services and other
  finished pages arrive whole, and the workspace opens with its own placeholder.
- **The sign-in placeholders** use the same shell as the forms, so the form appears
  in place. The admin one is unchanged.
- **Cut-off pages in the shared cache.** See "Edge cache in front of Next.js" in
  `docs/cloudflare-deployment.md`. Reproduced and fixed on a local Worker.

About one load in several hundred of `/sign-in` or `/sign-up` drew the form twice,
roughly a second after it appeared: see "The form that was drawn twice" below.

## Failed reads are tried once more (13 December 2026)

Cloudflare's own records for the 24 hours before this change: 337 of about 37,000
requests (0.9%) were ended for using too much CPU, and the sender got a 503. About
200 were tender pages, mostly asked for by search crawlers. The signed-in ones were
`/api/account/session`, `/api/activity`, `/workspace` actions, `/api/workspace` and
`/api/workspace/quotes`.

One such answer to the account request replaced the whole workspace with "temporarily
unavailable". `src/lib/read-again.ts` now repeats a failed read once, after 0.4 s,
before showing an error. Only reads: a change that failed may still have been saved.
Checked with faked answers, phone and desktop: after one 503 the list loads with no
message; after two, the message appears as before.

## Cheaper tender pages, lighter pages everywhere (13 December 2026)

First renders of 60 tender pages, local production build:

| | Before | After |
| --- | --- | --- |
| CPU per page (profiled) | 42 ms | 23 ms |
| Page size, median | 211 KB | 147 KB |
| Time to build, median | 758 ms | about 500 ms |

- Sorting the buyer directory took about 11 ms of each page: `localeCompare` looked up
  its rules again for every pair. One reused `Intl.Collator` gives the same order.
- Tender pages keep the buyer directory for ten minutes instead of reading all of it
  each time, and read it alongside the related tenders.
- The two "not found" screens, each with a full footer, travelled in every page's
  data. They now load when shown (`src/components/not-found-screens.tsx`). Real 404s
  still arrive complete, and look and answer as before.

A page still costs more than the 10 ms the Free plan allows, so some first renders can
still fail. Compare the share of `exceededCpu` outcomes after a day or so.

## Saving, checked with a stand-in server

To-dos, bid stage and quote autosave were run in Chrome, phone and desktop, against an
in-memory stand-in, including failed saves. One fix: when a to-do couldn't be added,
the message said "Try again" but the typed text was gone. It now comes back.
Team and account settings, quote PDF and deleting were covered in the next round.

## Dropped requests while signing in, and settings (13 December 2026)

Every account form was tried with its request answered by a 503 or cut off.

- **One dropped request replaced the sign-in, sign-up and password pages with
  "Something went wrong"; the email-code box took the whole app with it.** The form now
  stays, keeps the email and says what happened. It never sends twice by itself.
  `src/lib/auth/use-account-action.ts`; also used by invitations, not by admin sign-in.
  Redirects after sign-in, Google, server messages, and a form sent before its
  JavaScript arrives work as before.
- **"New quote" and "Delete quote" spun forever** after a dropped request. They now say
  so and can be tried again.
- **Settings said "Unsaved changes" for a moment after a save that worked.**
- **The invite box lost the cursor** after each invitation, closing the phone keyboard.

Settings, team, clients, deleting a bid or quote, the quote PDF and a session that
ended pass in Chrome, phone and desktop, against an in-memory stand-in.
Photo and logo uploads pass too: wrong and broken files, a failed upload, a 12-megapixel
photo (sent as 22 KB), and removing it. Not covered: admin, real phones.

### Testing the live site

After #299 went live, 34 requests got a 503 between 01:43 and 01:45 UTC. All 34 were
the test scripts' own, fetching about 90 uncached tender pages in a row. The next six
hours had none in about 1,570 requests. Space out live checks of uncached pages.

## The form that was drawn twice (13 December 2026)

Cause: the account's first answer sometimes arrived before the page's own script file.
React cannot apply an urgent update to a part it has not finished loading, so it threw
the visible form away, with anything typed, and drew it again. Making that one file
1.8 s late reproduced it on every load of `/sign-in`, `/sign-up` and `/forgot-password`.

The first answer is now a transition, so it waits for the page. Later answers, such as
signing out or another account, are still applied at once. The account menu appears as
soon after its answer as before (20 to 50 ms). If a page's script never arrives at all,
the header's sign-in links now wait too; that page did not work before either.

## Typing in settings on a phone (13 December 2026)

Every text box in settings, the bid panel and a quote line was measured with the
keyboard open, the iPhone way and the Android way. Settings was the only one wrong,
because it sets its own phone layout:

- iPhone: Save sat behind the keyboard, and the last two boxes in Quotes settings
  could not be scrolled into view.
- Android: the screen took 0.1 s to shrink, so the box was scrolled to a place that the
  Save bar then covered.

It now fills exactly the space above the keyboard, at once, like the other sheets.
The keyboards were simulated in Chrome, not tested on a phone.

## Every other text box, with a phone keyboard (13 December 2026)

Listed every text box outside admin and tested the ones not covered above: sign-in pages,
the email prompt and its code, all the search boxes, service requests, the quote page
and its pop-ups, and recording a submission. Text is at least 16px in each, so iPhones
do not zoom in.

One was wrong: in a quote, the "Link to a bid" list was taller than the space the
keyboard leaves, so its search box slid off the top. It now fits that space.

Not tested: the to-do due date and other date boxes open the phone's own picker, which
Chrome on a laptop cannot show.

The new password form (as a temporary local page) and the search on the "page not
found" screen were added later and pass too.

## Typing on a tablet or a phone held sideways (13 December 2026)

The checks above only used an upright phone. At tablet size (768 x 1024) and sideways
(812 x 375 and 667 x 375) the centred pop-ups were wrong:

- iPhone and iPad: they stayed where they were, partly behind the keyboard.
- Android: they took 0.1 s to shrink, so the box ended up behind a button bar.
- Sideways: pinned titles and button bars used up the space above the keyboard.

Pop-ups are now centred in the space the keyboard leaves and shrink at once
(`dialog.tsx`). On a screen at least 640px wide and at most 480px high, the `short:`
variant (`globals.css`) lets titles and button bars scroll with the content in settings,
bids and quote lines, and unpins the quote page's bottom bar.

Pop-up sizes and positions at 1440 x 900, 1280 x 640, 768 x 1024 and 375 x 812 without a
keyboard match the version before. Keyboards were simulated in Chrome.

## Two services, the service space and the admin portal (13 December 2026)

Services are now Tender drafting and Compliance house. Each request has its own space with
status, chat, files and quotes, for the customer (`/workspace/services`) and in admin
(`/admin/requests`). Admin was rebuilt in the app's own layout. How it works:
`docs/services.md`.

Tested against a local stand-in: this app's production build and every migration on real
PostgreSQL rules, with made-up people. Both sides were open at the same time.

- From request to done, in Chrome at 320 x 568, 375 x 812, 812 x 375, 820 x 1180 and
  1440 x 900, and in WebKit on a phone.
- Signed out (email code, then the request sends itself), someone else's request, wrong and
  empty files, a server that is down, slow sending, a reload halfway through a message,
  240 messages, declined and replaced quotes.
- Admin search, notes, status, accounts, site copy, tenders, log and security at all sizes.
- Typing with the keyboard open on phones, upright and sideways (simulated in Chrome).
- Dark mode, by eye.

Found and fixed on the way: two quick messages could arrive in the wrong order, loading
older messages lost your place, and a phone held sideways had no room for messages above
the keyboard.

The Worker went from 2790 to 2420 KiB. The PDF writer and the browser's copy of the
Supabase client were packed into the server although only the browser uses them.

Not tested: real emails, publishing from admin to GitHub, and real phones.

## Small polish round (13 December 2026)

- Sending a message no longer greys out the whole message box for a moment. A group now
  dims only when its field is disabled, not when a button in it is.
- Button contents are centred with a mouse. An invisible touch-area item pushed them 3 to
  4px to the left everywhere.
- Every browser-drawn dropdown, date picker and slider is a shadcn one. Dates open a
  calendar (in the middle of the screen on phones), which loads when it is first needed.
- Borders are one step darker, through the theme tokens.
- The signed-out header needed 372px, so pages slid sideways on 360px and narrower phones.
- A sent quote sits on the sender's side of the chat, the reply box in admin is ready to
  type in, shortcuts read "Ctrl K" on Windows, table headings line up with their columns,
  and a wrong address under `/admin` stays in admin.

`react-day-picker` was added for the calendar. The home page loads 12 KiB more script
(369 to 381 KiB) and the Worker went from 2420 to 2451 KiB.

Tested on the local stand-in in Chrome (320, 375, 812 x 375, 820 to 1920px, light and
dark) and WebKit on a phone: filters, both request forms, to-do and submission dates,
quotes, the guide editor, the log, documents, photo zoom and both full service journeys.
Not tested: real phones and a real Windows touch screen.

## Chat that never loses what you wrote (13 December 2026)

- A message that failed, or was still sending when you left the page, used to vanish. It is
  now kept for that tab and can be tried again. It keeps its id, so it is never added twice.
- Pasting more than 4,000 characters says the end was left out.
- Cells copied from Excel paste as text. They used to attach a picture.

Tested in Chrome and WebKit on both sides of the chat, with the server down, slow sending,
leaving halfway and 12 quick messages in a row. Four project tests that only failed on
Windows (line endings and path slashes) pass there now.

## Statuses, assignees, to-dos and feedback (14 December 2026)

- **Edit statuses** is the first item in every status menu, for bids and for to-dos. A
  workspace can rename, recolour, reorder, add and delete them.
- **Assignee** is a column in Bids: several people per bid, shown or hidden from View.
- Selecting bids offers Status, Assign and Add to-do, with outcomes, Archive and Delete
  under the three dots. Shift selects a range, and most changes can be undone.
- **My to-dos** is a table like Bids. Status, due date and assignee change in place, a
  finished to-do stays where it is until you leave, and several can be changed at once.
  It can be searched, filtered and grouped by due date, status or tender.
- **Give us feedback** sits under Guides (and in the account menu on phones). It arrives
  in admin under Feedback.
- Searching bids also finds them by the name the list shows.

The Worker went from 2451 to 2497 KiB. The two new migrations only add to the database
and work with the previous release, so they go in before the app.

Tested on the local stand-in in Chrome (desktop and phone) and WebKit (phone, dark):
every menu and bulk action with its undo, two people in one workspace, a workspace of
one, failed and slow saves, two people editing the statuses, 248 to-dos and the keyboard.
Not tested: real phones.
