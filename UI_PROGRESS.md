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
