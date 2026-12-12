# UI overhaul progress

Read `UI_OVERHAUL.md` and this file first after any context reset.

Branch: `ui-overhaul`. Local app: `npm run dev` on http://localhost:3000 (see the
spec for `.env.local`). Screenshots are taken with a headless Chrome script at
390, 768 and 1440px; `design/before/report.json` and `design/after/report.json`
hold status, final URL, horizontal overflow and console errors per shot.

## Status by step

| Step | State |
| --- | --- |
| 1. Audit | Public and signed-out routes done. Signed-in and admin routes **blocked**: the browser pane's sign-ins are for openbid.co.za, not localhost, and signing in needs the owner (emailed code, admin password and authenticator). |
| 2. Foundation | Done. Preset `b1YnRGtWS` applied (radix-nova, zinc, blue, bold menu accent). Restored: phone-sheet dialogs, toast click-through, drawer hand-off, pagination spinners, toaster placement, self-hosted Inter, hydration-safe `useIsMobile`. |
| 3. System | Done. `DESIGN.md` rewritten. Shared shell (`PageHeader`, `PAGE_CONTAINER`, app shell, auth shell) already existed and is kept. |
| 4. Screens | Public journeys done: card surfaces unified to the Card ring style, section titles unified, long tender titles clamped, hardcoded greys tokenised. Signed-in screens got the shared fixes (surfaces, titles, tokens) but are not visually checked. |
| 5. Stress test | Partial: public routes at three widths, deep links, unknown routes, signed-out access to protected routes. Signed-in flows blocked. |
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

## Signed-in and admin routes (blocked until a localhost sign-in)

/workspace, /workspace/quotes, /workspace/quotes/[id], /workspace/quotes/settings,
account settings dialog, /invitations/[id] (valid), /admin and its 15 sub-routes.

## Open issues and logged logic changes (need the owner)

- `/tenders/<missing id>` renders the not-found page with HTTP 200. Returning 404
  is a routing change, not UI, so it is logged rather than changed.
- 4 unit tests fail on Windows only (CRLF and path separators); untouched `main`
  fails the same 4 here. CI on Linux is unaffected.
- The dev-only PostHog notice is now a warning, not a console error, when no token
  is set locally.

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
| Expired session, failed requests, signed-in flows | **blocked**: no signed-in session on localhost |  |  |

### Signed-in screens

Captured from the live site (the owner's own account, look only, no data changed),
as "before": `design/before/signed-in/`. They already use the shadcn sidebar shell
and inherit this branch's shared fixes, but **after** screenshots need a signed-in
localhost session: a Google sign-in returns to openbid.co.za, and the emailed-code
sign-in on localhost was not used.

### Independent review (fresh subagent, 23 findings)

| # | Finding | Outcome |
| --- | --- | --- |
| 1 | Auth screens are three different designs | fixed: forgot-password and update-password use AuthShell and lose the site header; admin login shares AUTH_CONTROLS |
| 2 | Native browser validation on auth forms vs inline errors elsewhere | open: needs the server actions to return per-field errors (logic change) |
| 3 | Phone controls under 40px | fixed by a touch-only 4px hit area on every Button and a 40px area on the search button; visual sizes kept to the preset |
| 4 | Two primaries on the service page | fixed: header jump button is outline |
| 5 | Competing primaries (Clear filters beside Apply; workspace signed-out) | fixed Clear filters; workspace signed-out keeps Sign in as its one page action (header buttons are chrome) |
| 6 | Document row spills out of the card | fixed and measured |
| 7 | Listing pages hand-build headers with a bottom border | open: Discover-style band is intentional for listings; folding it into PageHeader is a larger refactor |
| 8 | Phone shows "← Parent" instead of the full trail | kept on purpose; DESIGN.md updated to say so |
| 9 | Section heading sizes differ in articles | partly fixed (card and section titles unified); article prose headings left |
| 10 | Buyers A–Z as 26 cards | open |
| 11 | Error pages use three patterns; signed-out workspace had no h1 | h1 fixed; patterns open |
| 12 | Footer missing on 404 / workspace / forgot-password | forgot-password is now an auth screen; others open |
| 13 | Missing tender/buyer/province returns HTTP 200; 404 tab title | 404 title fixed; status code is routing logic, logged for the owner |
| 14 | Phone tender detail puts Documents last | open: reordering is a product decision |
| 15 | "Sort By" casing, Apply shows a search icon | casing fixed; icon open |
| 16 | Phone menu is a dropdown, not a Sheet | open |
| 17 | Buyer pages lack the collection layout | open |
| 18 | Province tiles drop their arrow on phones | open |
| 19 | Primary buttons in several heights | partly: auth forms unified at 40px |
| 20 | Dark-mode band on tender header | open |
| 21 | Single-document preview shows a picker | open |
| 22 | Count and "All times SAST" wrap on phone | open |
| 23 | Privacy page says Vercel hosts the app | logged for the owner: legal copy |
