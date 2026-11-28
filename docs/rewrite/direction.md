# OpenBids rewrite: direction and decisions

> **Status: shelved, 28 November 2026.** The owner confirmed that the outage was
> Vercel Hobby's Fluid Active CPU allowance, and chose to stabilise the existing
> Next.js and Supabase app on Cloudflare Workers instead of rewriting it. See
> [Cloudflare deployment](../cloudflare-deployment.md). This document is kept as a
> record of the option considered. Round 1 of its Elephant-Goldfish review
> ([goldfish-review-round-1.md](goldfish-review-round-1.md)) found unresolved
> Blocker findings, including Neon's monthly compute cap and request counting on
> Workers. Address those before reviving it.

**Original status:** Direction agreed with the owner on 28 November 2026. This is
not an implementation plan. No code, infrastructure, data or account was changed
to follow it.

This document records why OpenBids is being rebuilt, the constraints the new
version must meet, the stack the owner has chosen and the decisions still open.
The migration plan will be drafted and reviewed separately.

## 1. Why a rewrite

### 1.1 Production is unavailable

Since November 2026 every production address returns
`HTTP 402 Payment Required` with `X-Vercel-Error: DEPLOYMENT_DISABLED`:

- `https://openbid.co.za`
- `https://www.openbid.co.za`
- `https://bids-za.vercel.app`

Vercel disabled the deployment after the account reached a plan usage limit.
Which limit was reached has not yet been confirmed from the Vercel dashboard.

### 1.2 Likely causes in the current code

These are inferences from the code, not measurements. Confirm them against the
Vercel usage breakdown before treating any one as the cause.

- **Every public page renders on a function for every request.** 21 route
  files export `dynamic = "force-dynamic"`, including the home page
  (`src/app/page.tsx`), tender detail pages (`src/app/tenders/[ocid]/page.tsx`),
  the buyer, industry and province directory pages under `src/app/tenders/`,
  and the sitemap (`src/app/sitemap.ts`). The sitemap lists every indexable
  tender, so search-engine crawlers are invited to request roughly 23,600
  uncached, server-rendered pages.
- **Middleware runs on public routes.** The matcher in `src/proxy.ts` includes
  `/` and `/tenders/:path*`, so the proxy runs before those pages render.
  Guests without an auth cookie skip the Supabase Auth call, but the function
  still runs.
- **PDF previews stream through a function.** `src/app/api/document-preview/route.ts`
  fetches each PDF from etenders.gov.za and streams it to the browser, with
  `maxDuration = 60`. This consumes function time and data transfer for every
  uncached preview.

The most recent merge before the outage, "Build public SEO directory and repair
tender indexation" (#89), added more server-rendered directory pages and
sitemap entries.

### 1.3 Goals

1. **Fast.** Public tender pages should load quickly for users in South Africa.
2. **No month-long outages.** Reaching a free-tier limit must never take the
   service down for a billing period.
3. **Free to run.** See the budget constraint below.
4. **A foundation for more.** OpenBids today covers discovering, saving and
   tracking tenders. The owner intends to grow it into a broader ecosystem.
   That scope is not defined yet, and this rewrite does not depend on it.

## 2. Constraints

- **Budget is $0** until OpenBids has a paying customer. Every service must run
  on a free tier.
- **Failure mode.** When a free-tier limit is reached, the preferred behaviour is
  requests failing until the daily limit resets. Silent overage billing, or a
  deployment disabled for the rest of the month, is not acceptable.
- **One-person team.** The owner builds and operates everything through Claude
  Code, so the stack should favour managed services and well-documented tools
  with first-party agent skills.
- **Keep shadcn/ui.** The look and feel will be elevated, but shadcn/ui remains
  the component foundation.
- **Replace Umami** (and the optional GA4 integration) with PostHog.

## 3. Current system at a glance

Snapshot taken on 28 November 2026 from the repository and the production
database. Row counts are planner estimates.

| Area | Current state |
| --- | --- |
| Application | Next.js 16 App Router, React 19, TypeScript, shadcn/ui, Tailwind CSS 4; about 27,000 lines of TypeScript under `src/` |
| Hosting | Vercel, functions pinned to `dub1` (`vercel.json`) |
| Database | Supabase Postgres in `eu-west-1`, 363 MB in total |
| Tenders | About 23,600 rows in `tenders` (212 MB). Most of the size is the raw OCDS payloads in the `raw_release` and `raw_tender` JSONB columns. |
| Search | Three `tsvector` columns on `tenders` (`search_vector`, `search_vector_v2`, `search_vector_v3`). The index on `search_vector` has never been scanned. |
| Documents | About 45,000 rows in `tender_documents`: links and metadata only. Supabase Storage holds no files. `downloaded_at`, `document_hash` and `file_size_kb` are never populated. |
| Source snapshots | About 16,000 rows in `tender_source_snapshots` (41 MB) |
| Users | 12 accounts in Supabase Auth; 14 rows in `workspace_bids` |
| Ingestion | Two `pg_cron` jobs call the `sync-tenders` Edge Function: one every 6 hours, one every 30 minutes. See [README.md](../../README.md#automatic-refresh). |
| Email | Resend for workspace invitations (`src/lib/email`) |
| Analytics | Umami (`src/app/layout.tsx`, `data-umami-event` attributes) and optional GA4 (`src/components/google-analytics.tsx`) |

## 4. Target stack

| Layer | Choice | Free allowance | Notes |
| --- | --- | --- | --- |
| App framework | TanStack Start with TanStack Router and TanStack Query, built with Vite, TypeScript | Free | Server-render public tender and SEO pages. Render workspace and account pages in the browser only, which keeps CPU per request low. |
| API | Hono, in the same Worker as the app | Free | `/api/*` is handled by Hono; every other path goes to TanStack Start. One deployment. |
| UI | shadcn/ui and Tailwind CSS 4 | Free | Same foundation as today, with a design pass. |
| Hosting | Cloudflare Workers with static assets; Cloudflare DNS for `openbid.co.za` | 100,000 requests a day and 10 ms of CPU per request; static assets are free and unlimited | Over the limit, requests fail until 00:00 UTC. There is no bill. |
| Edge cache | Cloudflare Cache API for public tender pages and API responses | Free | Cached responses use almost no CPU and do not wake the database. |
| Database | Neon Postgres, EU region, autoscaling capped at 0.25–0.5 CU | 1 GB storage and 100 CU-hours a month per project | Over the storage cap, writes fail. Neon does not bill overages on the Free plan. |
| Database access | Drizzle ORM with the Neon serverless driver | Free | Typed queries and migrations. |
| Authentication | Neon Auth (managed Better Auth): Google sign-in and email with password | 60,000 monthly active users per project | Managed rather than self-hosted, because hashing passwords inside a free Worker would exceed the 10 ms CPU limit. |
| Tender sync | GitHub Actions scheduled workflow running a Node script every 30 minutes | Unlimited minutes for public repositories | OCDS parsing is CPU-heavy, so it runs outside Cloudflare. GitHub can start scheduled runs several minutes late. |
| Raw source data | Cloudflare R2 for raw OCDS snapshots | 10 GB storage | Moving raw JSON out of Postgres keeps the database well under 1 GB. |
| Tender documents | No change in behaviour; see section 5 | — | — |
| Email | Resend | 3,000 emails a month, 100 a day | Also used as the email sender for Neon Auth. |
| Analytics and errors | PostHog EU Cloud: product analytics, session replay and error tracking | 1 million events and 5,000 recordings a month | Replaces Umami and GA4. |
| Bot protection | Cloudflare Turnstile on sign-up, plus free bot and crawler settings | Free | Protects the daily request allowance. |
| CI and deployment | GitHub Actions: type-check, test, then `wrangler deploy` | Free | — |
| Testing | Vitest and Playwright | Free | — |

Free allowances were checked against each provider's documentation on
28 November 2026. Re-check them before relying on a figure, because free tiers
change.

## 5. Tender documents

**Decision:** keep the current behaviour. OpenBids does not store tender
documents.

Today, `src/components/tender-documents.tsx` serves documents as follows:

| Action | Source of the file |
| --- | --- |
| PDF preview | `/api/document-preview` fetches the file from etenders.gov.za and streams it to the browser |
| Word, Excel or PowerPoint preview | Microsoft's Office viewer (`view.officeapps.live.com`) fetches the file from etenders.gov.za |
| Image preview | The browser loads it from etenders.gov.za |
| Download | A direct link to etenders.gov.za |

The PDF route responds with `Cache-Control: public, max-age=3600, s-maxage=86400`,
so the Vercel CDN keeps a recently previewed PDF for up to 24 hours. In the new
version, the Worker streams PDF previews the same way and stores them with the
Cloudflare Cache API to keep that behaviour. The Cloudflare cache is held per
data centre, so a PDF cached in one city may not yet be cached in another.

**Why not store documents:** storing them was considered and set aside for now.
A random sample of 40 documents on open tenders averaged 1.7 MB (median 0.6 MB,
largest 17.8 MB). At that average, the documents on currently open tenders
total about 13.6 GB, which already exceeds R2's 10 GB free tier. Documents can be
stored in R2 later, once the budget allows, without changing the rest of the
design.

## 6. Free-tier risks

| Risk | Effect if reached | Mitigation |
| --- | --- | --- |
| 100,000 Worker requests a day | Requests fail until 00:00 UTC | Serve static assets without invoking the Worker, cache public pages at the edge, and restrict aggressive crawlers |
| 10 ms CPU per request | The request fails with Cloudflare error 1102 | Server-render only public pages, cache rendered output, and keep sync and password hashing out of the Worker |
| Neon 100 CU-hours a month | The database suspends until the monthly reset | Cap compute at 0.25 CU, let it scale to zero, and serve repeat reads from the edge cache |
| Neon 1 GB storage | Writes fail | Move raw OCDS payloads to R2; drop the unused search column and index |
| Resend 100 emails a day | Further emails fail that day | Current volume is far lower; monitor once sign-ups grow |

## 7. What carries over

The rewrite replaces the framework, hosting and data access, but much of the
domain logic is framework-independent and should be ported rather than rewritten:

- OCDS parsing and normalisation: `src/lib/etenders/ocds.ts` and the shared
  ingestion code in `supabase/functions/_shared/`
- Weighted tender search SQL in `supabase/migrations/20261004120000_add_weighted_tender_search.sql`
  and later search migrations
- Workspace rules, bulk editing, checklist autosave and invitations: `src/lib/workspace/`
- Tender formatting, filters, calendar export and SEO helpers: `src/lib/tenders/`
  and `src/lib/seo.ts`
- Existing unit tests under `src/lib/`
- Product and design guidance in [PRODUCT.md](../../PRODUCT.md) and [DESIGN.md](../../DESIGN.md)

## 8. Open decisions

These must be settled before or during migration planning:

1. **Tender data:** re-ingest the catalogue from the OCDS API, or migrate the
   existing rows and historical source snapshots?
2. **AI document features:** are summaries or requirement extraction from tender
   documents part of the first version?
3. **Design direction:** keep the restrained style described in PRODUCT.md, or
   take a bolder direction?
4. **Repository:** build the new version in this repository or in a new one?
5. **Existing accounts:** how to move the 12 Supabase Auth users to Neon Auth,
   for example by asking them to reset their password or sign in with Google.
6. **Authorisation:** Supabase row-level security currently enforces access to
   workspace data. With Hono and Drizzle, that responsibility moves into API
   code, or must be kept in Postgres row-level security under Neon.
7. **Vercel cause:** confirm which usage limit was reached, so the new design
   demonstrably avoids it.

## 9. Agent tooling

These were installed for Claude Code at user level on 28 November 2026, so they
are available in any repository. The Cloudflare API and PostHog connectors still
need the owner to sign in before they can be used.

| Area | Skills | MCP connector |
| --- | --- | --- |
| Cloudflare | `cloudflare`, `wrangler`, `workers-best-practices` | Cloudflare API MCP (`mcp.cloudflare.com/mcp`) |
| Neon | `neon`, `neon-postgres`, `neon-auth`, `neon-drizzle` | Neon MCP |
| Authentication | `better-auth-best-practices` | — |
| API | `hono` | — |
| App framework | `tanstack-start-best-practices`, `tanstack-router-best-practices` | Context7 for current documentation |
| UI and design | `shadcn`, `frontend-design`, `impeccable` | shadcn MCP |
| Analytics | `posthog-instrumentation` | PostHog MCP |
| Email | `resend` | Resend MCP |
| Testing | `playwright-cli` | — |
| Data export from the current system | — | Supabase MCP |

Design and planning documents for the rewrite are reviewed with the
Elephant-Goldfish Model (EGM) plugin.
