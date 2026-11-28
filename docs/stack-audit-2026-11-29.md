# Stack audit — 29 November 2026

Audit of OpenBids one day after production moved from Vercel to Cloudflare Workers
(PR #90) and the design preset rollout (PR #91). It records what runs where,
what was measured in production, what is now legacy, and what is still open.

## 1. What runs where

| Concern | Service | Plan | Notes |
| --- | --- | --- | --- |
| Web app (Next.js 16.4, App Router) | Cloudflare Workers, worker `openbid`, via the OpenNext adapter | Workers Free | Entry `custom-worker.ts`; config `wrangler.jsonc` |
| Domain and DNS | Cloudflare zone `openbid.co.za` | Free | Active. `www` serves the app; the apex redirects to `www` (308) |
| Page cache (ISR) | Workers KV `openbid-next-inc-cache`, with the Cache API in front | Free | Tender detail pages, refreshed every 15 minutes |
| Listing cache | Cache API, from `custom-worker.ts` | Free | Discover and directory pages, 5 minutes |
| Database, auth, row-level security | Supabase project `bids`, `eu-west-1` | Free | Unchanged by the move |
| Tender sync | Supabase `pg_cron` calling the `sync-tenders` Edge Function | Free | Every 30 minutes, plus a 6-hourly recent refresh |
| Transactional email | Resend, sending domain `send.openbid.co.za` | Free | Invitations are disabled until `RESEND_API_KEY` is set on Cloudflare |
| Analytics | Umami (script in `src/app/layout.tsx`) and optional GA4 | Free | PostHog is a stated future preference, not adopted |
| CI | GitHub Actions `CI` (tests, lint, typecheck, Worker build, size budget) | Free (public repo) | Required check on `main` |
| Deploy | GitHub Actions `Deploy to Cloudflare` on every push to `main` | Free | Uses `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` |

## 2. Verified live (29 November 2026)

- `https://www.openbid.co.za/` returns 200 from Cloudflare; `https://openbid.co.za/` redirects to `www` with 308.
- Listing edge cache: Discover, a filtered Discover URL and a buyer directory page return
  `X-OpenBids-Edge-Cache: HIT` in about 0.2 s after the first request, against about 0.9 s on a miss.
- Tender detail pages are served from the page cache (`s-maxage` counting down from 900).
- Both deploys on `main` (#90 and #91) succeeded through `Deploy to Cloudflare`.
- Worker secrets present: `SUPABASE_SECRET_KEY`, `CUSTOMER_AUTH_RECOVERY_SECRET`.
- Not verified in this audit: a full signed-in session (sign-in, workspace edit, sign-out) on
  the production domain.

## 3. Production measurements (24 hours to 29 November)

From Workers analytics and a 2,000-event sample of Workers Observability:

| Metric | Value | Free limit |
| --- | --- | --- |
| Worker requests | About 6,580 | 100,000 a day |
| Successful | 6,431 | — |
| Failed with `exceededResources` (CPU limit) | **77 (about 1.2%)** | — |
| Client disconnected | 75 | — |
| CPU time, successful requests | p50 4.3 ms, p90 27.6 ms, p99 405 ms | About 10 ms per request |
| Workers KV reads | 3,014 | 100,000 a day |
| Workers KV writes | **722** | **1,000 a day** |

CPU by route (sample):

| Route | Requests | CPU p50 | CPU max |
| --- | --- | --- | --- |
| `/tenders/<ocid>` | 53 | 50 ms | 624 ms |
| `/api/account/session` | 40 | 16 ms | 138 ms |
| `/workspace`, `/api/workspace`, `/api/activity` | 64 | 12–22 ms | 161 ms |
| `/` (Discover) | 26 | 6 ms | 168 ms |
| Buyer, industry and province directories | 30 | 8–10 ms | 217 ms |

**Reading:** the public listing pages are healthy because of the edge cache. The risk has
moved to **tender detail pages**. Crawlers request a different tender almost every time, so
most requests are first renders: about 50 ms of CPU each, and each one writes the new page
to KV. That pattern explains both the `exceededResources` failures and KV writes running at
72% of the daily cap. If writes pass 1,000 in a day, pages are no longer cached and every
view re-renders, which would raise CPU failures further. This is the highest-priority
follow-up (section 6).

Vulnerability scanners also reach the Worker (`/laravel.log`, `/server-status`,
`/swagger.js` and similar). Each probe uses a Worker request.

## 4. Legacy removed in this change

| Item | Why it was legacy | Change |
| --- | --- | --- |
| `vercel.json` (`regions: dub1`) | Vercel-only configuration | Deleted |
| `public/next.svg`, `vercel.svg`, `file.svg`, `globe.svg`, `window.svg` | create-next-app placeholders; no references | Deleted |
| `src/components/header-tender-search.tsx` | Header search was removed in #76; no importers | Deleted |
| `lucide-react`, `clsx`, `tailwind-merge` dependencies | Not imported anywhere: icons are Tabler (`components.json`), class merging uses the `cn` package | Removed from `package.json` |
| `workers_dev: true` | Bootstrap address used before the domain moved; it serves a duplicate of the site without the edge cache | Disabled |
| Codex-specific workflow wording (`codex/` branches, "Codex determines…", PR checklist) | Work is now done with Claude Code | Made agent-neutral, with Claude Code as the primary agent |
| Vercel steps in `docs/authentication.md` and `docs/google-campaign-measurement.md` | Hosting moved | Pointed at Cloudflare (`wrangler.jsonc` vars and `wrangler secret`) |
| Vercel and Codex references in historical records (`docs/performance-readiness.md`, `plans/`, incident and QA notes) | Historical | Left unchanged, with a note that they describe the earlier setup |

Kept on purpose:

- `VERCEL_ENV` checks in `src/app/robots.ts` and `src/lib/seo.ts`. They always evaluate as
  production on Cloudflare, which is correct for the live site. Replacing them needs a
  decision about preview indexing (section 6).
- `export const maxDuration` in `/api/document-preview` and `/api/sync`. Cloudflare ignores
  them, and removing them changes nothing at runtime.
- `.codex/hooks.json` and `.agents/skills/impeccable/`. They are Codex tooling for the
  Impeccable design skill. Remove them only if Codex will no longer be used (section 6).

## 5. Still the owner's to do

| Item | Why |
| --- | --- |
| Disconnect the Vercel project from GitHub (Vercel → Project → Settings → Git), then delete the project | Vercel still posts a failing "Vercel" check on every PR (#91 included). It no longer blocks merging |
| Rotate the Supabase secret key | It appeared in a chat transcript on 28 November. Create a new key, `npx.cmd wrangler secret put SUPABASE_SECRET_KEY`, then delete the old key |
| Restore search-engine verification | The live site has no `google-site-verification` or `msvalidate.01` tag. If Search Console or Bing were verified by meta tag through Vercel variables, add the public tokens to `.env.production` (`GOOGLE_SITE_VERIFICATION`, `BING_SITE_VERIFICATION`), or verify through Cloudflare DNS instead |
| Set `RESEND_API_KEY` with `wrangler secret put`, then set `WORKSPACE_INVITATIONS_ENABLED` to `"true"` in `wrangler.jsonc` | Workspace invitations are off until then |
| Remove the deprecated "Cloudflare Developer Platform" connector | Replaced by the Cloudflare API connector |

## 6. Follow-up work (not in this change)

1. **Tender detail CPU and KV writes (highest priority).** Reduce first-render cost and KV
   writes for `/tenders/<ocid>`. Options to evaluate: render related tenders and documents
   on demand instead of on every page render, lengthen the regeneration window, and limit
   which tenders the sitemap invites crawlers to.
2. **Block scanner paths** with a free Cloudflare WAF custom rule (for example `*.log`,
   `/server-status`, `/wp-*`), so they never reach the Worker.
3. **Authenticated API CPU.** `/api/account/session`, `/api/workspace` and `/api/activity`
   run at 12–22 ms p50. They are private, so they cannot be shared-cached.
4. **Preview indexing.** Replace `VERCEL_ENV` with a deploy-neutral setting if hosted
   previews (`wrangler versions upload`) are used, so preview URLs are never indexed.
5. **Duplicate ingestion pipeline.** `/api/sync` (`src/lib/etenders/ocds.ts`) and the
   `sync-tenders` Edge Function implement the same import with different behaviour, and a
   backfill exceeds Workers Free CPU. Decide whether to remove the route and keep the Edge
   Function as the only importer.
6. **Codex tooling.** Remove `.codex/` and `.agents/` if Codex is no longer used; the
   Impeccable skill is installed for Claude Code separately.
