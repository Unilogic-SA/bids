# UI overhaul spec

## Fill in before running
- shadcn preset code: `b1YnRGtWS` (so the apply command is `npx shadcn@latest apply --preset b1YnRGtWS`)
- Reference screenshots: `design/reference/` (`reference-01.png` to `reference-05.png`)
- How to run the app locally:
  1. `npm install`
  2. Create `.env.local` from `.env.example`. The public values (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL`) can be copied from `.env.production`. Set `NEXT_PUBLIC_SITE_URL` and `CUSTOMER_AUTH_SITE_URL` to `http://localhost:3000`. Leave analytics IDs, `RESEND_API_KEY` and `WORKSPACE_INVITATIONS_ENABLED` blank so no real emails or analytics are sent.
  3. `npm run dev`, then open `http://localhost:3000`
  - Checks: `npm run build`, `npm run typecheck`, `npm run lint`, `npm test`
  - `npm run preview` runs the Cloudflare Worker build at `http://localhost:8787` (not needed for UI work)
- Test logins (one per user role, never real customers):
  - Visitor (signed out): no login needed
  - Customer, workspace owner: the owner's own account (address kept out of this public repository), sign-in by emailed code. The owner types the code into the browser; the agent does not read or enter it.
  - Workspace member: `<SECOND TEST ACCOUNT, OR MARK BLOCKED>`
  - Admin (`/admin`): admin password plus authenticator code (TOTP). The owner signs in; the agent does not handle either.

## Why this matters
This app is about to go live, and paid media will send new users to it, many of them on phones. Core functionality is in good shape. The UI is not: it was built up by different agents and is inconsistent across screens, on both mobile and desktop.

The bar: it should look and feel like one product from a well-funded startup with a principal product designer and a design systems team. The screenshots in `design/reference/` show that bar, built entirely from shadcn components with our preset. Study them closely before touching code. Match their spacing, hierarchy, density, component choices and composition, applied to our content. Do not copy their placeholder content or add features just because a screenshot shows them.

## Rules
- Use shadcn components and blocks first (sidebar, sheet, drawer, dialog, table, card, form/field, empty, skeleton, sonner and so on). Check the registry and docs before writing anything custom. Write custom UI only when nothing fits, and say why.
- Style through theme tokens. No hardcoded colours, one-off radii, shadows or arbitrary pixel values.
- Keep functionality intact: routes, data, APIs, auth, permissions and business logic behave as before. If a UX fix needs a logic change, log it and ask at the end.
- Improve UX where it is clearly wrong: misplaced back buttons, confusing navigation, dead ends, unclear labels, too many steps, inconsistent placement of actions.
- Work on a new branch. Commit in small steps. Do not deploy, merge to main, run destructive migrations, or send real emails, payments or messages.

## Specific patterns to remove
- Different button styles or sizes for the same kind of action
- More than one primary button competing in a view
- Cards nested inside cards, and borders used where spacing would do
- Mixed icon sets or icon sizes
- Page headers, spacing and content widths that change from screen to screen
- Desktop layouts squeezed onto mobile (wide tables, tiny tap targets, horizontal scroll, dialogs that should be drawers)
- Blank screens while loading, raw error messages, empty states with no next step
- Decorative gradients, emoji as icons and filler copy, unless the reference screenshots use them

## Order of work
Keep progress in `UI_PROGRESS.md` and update it as you go. After any context reset, read this spec and that file first.

1. **Audit.** Run the app. List every route, user role, journey, modal, drawer, form and clickable element. Screenshot every screen at 390px, 768px and 1440px into `design/before/`. Record each inconsistency and UX problem.
2. **Foundation.** Commit a clean starting point, then apply the preset with `npx shadcn@latest apply --preset <PRESET_CODE>`. This can overwrite components, so review the diff and restore any customisation that functionality depends on.
3. **System.** Before editing screens, write `DESIGN.md`: type scale, spacing, page layout, navigation on mobile and desktop, button hierarchy, forms, tables, feedback and states. Build the shared app shell and shared patterns first.
4. **Screens.** Migrate journey by journey, starting with what a new visitor from an ad sees first: landing, sign up, sign in, onboarding, first core task. Then everything else, including settings, error pages and 404.
5. **Stress test.** In a real browser at all three widths, click every button, link, menu and control. Submit every form empty, invalid, valid and twice in quick succession. Test very long names, very large and zero amounts of data, slow network, failed requests, expired sessions, unauthorised access, refresh mid-flow, browser back and forward, deep links, keyboard-only use, focus states, contrast, and light and dark mode if both exist. Record each result and fix what fails.
6. **Independent review.** Give a fresh subagent only this spec, the screenshots and the running app. Ask it to find where the app still falls short of the references or breaks. Fix what it finds, then review once more.

## Done means
- Every route and journey in the audit is marked checked at all three widths, with after screenshots in `design/after/`
- Every clickable element and edge case has a recorded pass, or is listed as blocked with the reason
- Build, type check, lint and existing tests pass
- No console errors on any journey
- No open issue that blocks a user or is visibly inconsistent
