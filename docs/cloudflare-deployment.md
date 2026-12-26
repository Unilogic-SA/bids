# Cloudflare deployment

OpenBids runs on **Cloudflare Workers** through the
[OpenNext Cloudflare adapter](https://opennext.js.org/cloudflare). The app is
still the same Next.js App Router application. Supabase remains the database,
authentication provider and tender-sync scheduler.

This replaced Vercel hosting in November 2026. Vercel's Hobby plan includes
4 hours of Fluid Active CPU per rolling 30 days. OpenBids exceeded it and Vercel
paused every deployment, with no unblock available. A paused Hobby account
cannot deploy a fix until the 30-day window clears.

## Why Cloudflare Workers

| | Vercel Hobby | Cloudflare Workers Free |
| --- | --- | --- |
| Included usage | 4 CPU-hours per rolling 30 days | 100,000 requests a day; 10 ms CPU per request |
| When the limit is reached | Deployments paused, usually for the rest of the 30 days | Requests over the daily limit fail until 00:00 UTC, then service resumes |
| Bandwidth | Metered | Not charged |
| Cost | $0 | $0 |

Netlify's free plan was also considered. It pauses projects for the rest of the
billing cycle when its 300 monthly credits run out, and each production deploy
costs 15 credits, so it has the same failure mode as Vercel.

## What changed in the app to fit

The Vercel outage was caused by the app re-rendering public pages on every
request. These changes make public traffic cheap on any host:

| Change | Where | Effect |
| --- | --- | --- |
| Tender detail pages are cached and refreshed every 15 minutes (ISR) | `src/app/tenders/[ocid]/page.tsx` | A repeat view is served from cache (about 20 ms locally) instead of a full render |
| No separate data cache for tender details (removed 29 November 2026) | `src/lib/tenders/public-detail.ts` | The page cache is enough; the extra `unstable_cache` layer doubled Workers KV writes per render |
| The "back to results" link is resolved in the browser | `src/components/tender-listing-return-link.tsx` | Tender pages no longer depend on `?from=`, so they can be cached |
| Public routes removed from the proxy matcher | `src/proxy.ts` | `/` and `/tenders/*` no longer get `private, no-store`, and no longer run the proxy |
| Sitemap rebuilt at most hourly | `src/app/sitemap.ts` | Crawlers no longer trigger a full catalogue read on every fetch |
| Dynamic social image replaced with a static PNG | `public/opengraph-image.png` | Removes `@vercel/og` (about 1.5 MB of WebAssembly and fonts) from the Worker |
| Apex domain redirects to `www` | `next.config.ts` | Previously done by Vercel |

A regression test (`src/lib/auth/proxy.test.ts`) keeps public catalogue routes out
of the proxy matcher.

### Edge cache in front of Next.js

A Next.js render on the live Worker costs roughly 15–40 ms of CPU for Discover
and directory pages and 40–60 ms for a first tender detail render, above the
Free plan's 10 ms. Even serving an already-cached page through Next.js costs
6–10 ms. Profiling shows most of that is Next.js's own rendering and cache
serialisation, not app code, so it cannot be optimised away.

`custom-worker.ts` (the Worker entry) therefore keeps a shared copy of public
pages in the Cloudflare cache, so repeat views cost about 1 ms and never reach
Next.js. A copy is served as is for 5 minutes. After that it is still served
(`X-OpenBids-Edge-Cache: STALE`) while the page re-renders in the background,
for up to 1 hour (listings) or 6 hours (tender pages). Until 2 December 2026
copies simply expired after 5 minutes, and only about 4% of tender page views
were hits. Cache keys include the Worker deployment ID (`CF_VERSION_METADATA`
binding), so cached HTML never outlives the `/_next/static` files it
references. Rules and tests are in `src/lib/edge-cache.ts`:

| Page | Cache key |
| --- | --- |
| Discover (`/`) and buyer, industry and province directories | Full URL, including the query (search, filters, `?page=`) |
| Tender detail (`/tenders/<ocid>`) | Path only: the query (`?from=`, tracking parameters) does not change the HTML |

Search crawlers get their own copy of each page. Next.js streams page metadata
into the body for people, but renders it in `<head>` for user agents listed in
`htmlLimitedBots` (`src/lib/html-limited-bots.ts`). The two versions differ, so
the cache key gains `__html=limited` for those crawlers. Without it, Googlebot
could be served a copy rendered for a person, with no canonical in `<head>`.

Only `200` HTML responses without `Set-Cookie` are stored. Client-side
navigation payloads (`RSC`), sub-routes of `/tenders/<ocid>`,
`404`s and every private route bypass it. A response carries
`X-OpenBids-Edge-Cache: HIT`, `STALE` or `MISS`.

Addresses under `/tenders/` that can't be a tender (scanners, mistyped links)
never start their own render. They share one copy of the app's "Tender not
found" page, rendered once per deployment and kept for a day; if that render
fails, a plain page answers instead.

Browsers get their own rules (13 December 2026):

- Pages and prefetched page data are sent as `max-age=0, must-revalidate`
  (`withBrowserCacheControl`). Next.js's own header allowed 30 days of
  stale-while-revalidate, so a returning visitor could get a page from an
  earlier deploy whose stylesheet no longer existed.
- `public/_headers` marks `/_next/static/*` as immutable for a year. The file
  names contain a content hash. Before, every repeat view re-checked about 50 files.

The Worker also answers `/api/account/session` itself for visitors without a
Supabase auth cookie (always `{"status":"signed-out"}`), instead of starting
Next.js for a request every page makes.

A render that goes into this cache is cut loose from the visitor who asked for it
(`custom-worker.ts`). Otherwise leaving early ended the render, and the cut-off page,
without its tenders, was stored for everyone.

The first view of each tender is still a full render. Crawlers visiting many
different tenders are the main remaining source of CPU-limit failures; see
[stack-audit-2026-11-29.md](stack-audit-2026-11-29.md). The Cache API does not work on `workers.dev` addresses,
so this cache, and the regional page cache, only take effect on the custom domain.

## How caching works on Workers

- Cached pages are stored in R2 (bucket `openbid-next-inc-cache`, binding
  `NEXT_INC_CACHE_R2_BUCKET`), with each data centre's Cache API in front
  (`open-next.config.ts`). Every page render or regeneration is one R2 write.
- Until December 2026 the page cache was Workers KV, whose Free plan allows only
  1,000 writes a day. Crawlers requesting many different tender pages pushed it
  to the limit, so it moved to R2: the free tier allows 1 million writes
  (Class A) and 10 million reads (Class B) a month, and 10 GB of storage. The
  KV namespace `openbid-next-inc-cache` is kept, unbound, as a rollback target.
- Each deploy writes its cached pages under a new build ID prefix
  (`incremental-cache/<build id>/`), and earlier builds' copies are never read
  again. A bucket lifecycle rule ("Expire page cache objects after 14 days",
  added 5 December 2026) deletes objects under `incremental-cache/` 14 days after
  they were written. Without it the bucket grew about 300 MB a day towards the
  10 GB free storage. A deleted page is simply rendered again on its next view.
- Static files (JavaScript, CSS, fonts, images, `opengraph-image.png`) are
  Workers static assets. They are free, unlimited, and do not count as Worker
  requests.

## Deploys and tabs left open

Each deploy replaces the `/_next/static` files; the previous build's chunks are
no longer served. A tab opened before the deploy still runs the old build, so its
next client-side navigation can fail with a `ChunkLoadError` (a `404` on an old
chunk), and its Server Actions get `409 Server Action unavailable`. On
6 December 2026 real visitors hit these within minutes of each deploy and saw
the error page.

The error boundaries (`src/app/error.tsx`, `src/app/global-error.tsx`,
`src/app/workspace/error.tsx`) reload the page once when the error is a chunk
load failure (`src/lib/stale-deployment.ts`), which loads the current build. The
quote editor stops autosaving and asks for a reload when its save action is
unknown, instead of retrying every 5 seconds. OpenNext's skew protection would
serve old builds instead, but it is experimental and needs a Cloudflare API
token at deploy time, so it is not used.

A page opened within seconds of a deploy can get its HTML from one build and be
refused its scripts by the other. React then never starts, so no error boundary
runs. `FIRST_LOAD_RECOVERY_SCRIPT`, inline in the root layout, reloads such a page:
only while it is loading, only when a file is really missing (`404`), and at most
four times in a minute.

Every deploy also empties the edge cache (keys include the deployment ID) and
starts a new page-cache prefix in R2, so the first views after a deploy are full
renders. Batching merges into fewer deploys keeps pages fast.

## Firewall rule for scanners

On the first production day, about 70% of Worker requests were vulnerability
scanners probing for paths like `laravel.log`, `.env`, `phpinfo`, `wp-admin`
and `swagger.json`. A free Cloudflare WAF custom rule on the `openbid.co.za` zone
("Block vulnerability-scanner paths before they reach the Worker", added
29 November 2026) blocks request paths containing `.log`, `.php`, `.env`,
`env.`, `/wp-`, `laravel`, `phpinfo`, `swagger`, `server-status`,
`server-info`, `error_log` or `/cgi-bin`, paths starting `/env`, and dot-paths
(`/.git`, `/.env`) except `/.well-known/`. Blocked requests get a `403` from
Cloudflare and never count as Worker requests.

A second rule ("Block Meta AI training crawler (meta-externalagent) except
robots.txt", added 8 December 2026) blocks that user agent everywhere except
`/robots.txt`, which also disallows it. From 5 December it made about 60% of
Worker requests and half of the CPU-limit failures. Meta's link previews
(`facebookexternalhit`) and search indexer (`meta-webindexer`) are not blocked.
To undo it, disable the rule in Security → WAF → Custom rules; to let the
crawler back in fully, also remove its `Disallow` entry from `src/app/robots.ts`.

No OpenBids route, slug or OCID matches these patterns. If a new route ever
needs one (for example a `.php` path), update the rule first in
Security → WAF → Custom rules.

## Limits to watch

| Limit (Free) | What happens | Where to watch |
| --- | --- | --- |
| 100,000 Worker requests a day | Further requests fail until 00:00 UTC | Cloudflare dashboard → Workers → openbid → Metrics |
| 10 ms CPU per request | That request fails with error 1102 (503). In the browser, reads are tried once more (`src/lib/read-again.ts`) | Workers → openbid → Observability (CPU time per request) |
| 3 MiB compressed Worker size | Deploy is rejected | CI step `npm run cf:size` (budget 2,800 KiB) |
| R2 1M writes and 10M reads a month, 10 GB | Cache operations are billed beyond the free tier | R2 → openbid-next-inc-cache → Metrics |

First production day (to 29 November 2026): about 6,580 requests, 77 failed on the CPU
limit (mostly first renders of tender detail pages), and 722 KV writes. See
[stack-audit-2026-11-29.md](stack-audit-2026-11-29.md) for the measurements and the
follow-up to reduce tender-page CPU and KV writes.

## Configuration

### Committed, non-secret

- `wrangler.jsonc`: Worker name `openbid`, R2 page-cache binding, custom domains,
  `CUSTOMER_AUTH_SITE_URL`, `WORKSPACE_INVITE_FROM`, `WORKSPACE_INVITATIONS_ENABLED`.
- `.env.production`: public build-time values (`NEXT_PUBLIC_SUPABASE_URL`,
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL`, GA4 ID). The
  publishable key is designed to be exposed to browsers.

### Secrets (never committed)

Set each one with `npx wrangler secret put <NAME>`. Wrangler prompts for the
value, so it is never echoed or stored in shell history.

| Secret | Required | Source |
| --- | --- | --- |
| `SUPABASE_SECRET_KEY` | Yes: auth callback, workspace bootstrap, admin | Supabase dashboard → Project Settings → API Keys → secret key |
| `CUSTOMER_AUTH_RECOVERY_SECRET` | Yes: password recovery | Any random value of at least 32 bytes. Rotating it only invalidates recovery links in flight |
| `RESEND_API_KEY` | For workspace invitations and service request emails | Resend dashboard → API Keys (sending access, domain `openbid.co.za`) |
| `GITHUB_APP_ID`, `GITHUB_APP_INSTALLATION_ID`, `GITHUB_APP_PRIVATE_KEY` | For Publish in the admin content editor | The "OpenBid content" GitHub App. Production Worker only: never repository secrets, never Previews. See [docs/content-publishing.md](content-publishing.md) |
| `SERVICES_INBOX` | For service requests | The team inbox that gets "New request" emails. One or more addresses, separated by commas. Kept as a secret so it stays out of the repo and survives deploys |

Production sets `WORKSPACE_INVITATIONS_ENABLED="true"`. Invitations still show as
unavailable until the `RESEND_API_KEY` secret is set on the Worker, because the
app checks for both. Previews keep the flag off and have no key.

### GitHub Actions secrets

`.github/workflows/deploy-cloudflare.yml` deploys every push to `main` after
tests, lint and typecheck pass. CI does not run again on `main`: the deploy job's
own checks are the gate. It needs:

- `CLOUDFLARE_API_TOKEN`: a Cloudflare API token from the "Edit Cloudflare
  Workers" template, scoped to this account and the `openbid.co.za` zone.
- `CLOUDFLARE_ACCOUNT_ID`: shown by `npx wrangler whoami`.

## DNS

`openbid.co.za` is a Cloudflare zone (Free plan, nameservers
`coen.ns.cloudflare.com` and `kia.ns.cloudflare.com`), active since
29 November 2026. Both hostnames are Worker custom domains declared in
`wrangler.jsonc`; Cloudflare manages their records and certificates. The
`workers.dev` address is disabled, so the custom domain is the only public
entry point.

Records that must stay in the zone for Resend email sending (DNS only, not proxied):

| Type | Name | Value |
| --- | --- | --- |
| TXT | `resend._domainkey` | the DKIM key from Resend (Domains → openbid.co.za) |
| MX | `send` | `feedback-smtp.eu-west-1.amazonses.com`, priority 10 |
| TXT | `send` | `v=spf1 include:amazonses.com ~all` |

The domain's registrar is outside Cloudflare; only its nameservers point here.

## Commands

```sh
npm run preview     # build and run the Worker locally in workerd (http://localhost:8787)
npm run deploy      # build and deploy to production (CI does this on main)
npm run cf:size     # check the compressed Worker size against the budget
```

`npm run dev` (Next.js dev server) still works for everyday development.

## Pull request previews

The `Quality` job in `.github/workflows/ci.yml` (the required check on `main`)
runs the checks, builds the Worker bundle once, and deploys that bundle as a
[Worker Preview](https://developers.cloudflare.com/workers/previews/) named
`pr-<number>`. It comments the URL on the PR, updates it on each push, and a
cleanup job deletes it when the PR closes. Forked and Dependabot PRs get the
checks but no Preview, because they never get Cloudflare credentials. A Preview
that fails to deploy fails the required check, which also catches a bundle that
production would reject.

- URL: `https://pr-<number>-openbid.<account-subdomain>.workers.dev`. Cloudflare
  adds `X-Robots-Tag: noindex` to workers.dev Preview URLs. The Worker adds its
  own too (`src/lib/preview-noindex.ts`): on any `*.workers.dev` or local host it
  answers `robots.txt` with `Disallow: /`, sets `X-Robots-Tag: noindex, nofollow`
  and replaces the page's robots meta tag with noindex. Previews run the same
  bundle as production, so the host is the only reliable signal.
- `preview_urls: true` in `wrangler.jsonc` turns on workers.dev Preview URLs.
  Production stays off workers.dev (`workers_dev: false`). The setting is applied
  by the next production deploy, or immediately from the dashboard: Workers &
  Pages, openbid, Domains, Worker URL, turn on Preview.
- Previews get only the `previews` block in `wrangler.jsonc`: public vars, no
  secrets, no page-cache binding (OpenNext renders without its page cache, so
  Previews never write to the production cache) and no self-reference service
  binding (that would call production). They read the public catalogue with the
  publishable key built from `.env.production`, as a browser does.
- Free plan: up to 100 Previews per Worker; the oldest is removed automatically.
  Preview requests count toward the account's 100,000 requests a day.
- The workflow uses the same `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`
  secrets as production deploys, as repository secrets. If they are scoped to the
  `production` environment only, add them as repository secrets too.
- Not available in Previews: password recovery and anything else that needs a
  server secret, and Google sign-in unless the Preview URL is added to Supabase's
  redirect allowlist.

## Ingestion is unchanged

The tender sync runs in Supabase: two `pg_cron` jobs call the `sync-tenders`
Edge Function (see the README). It never depended on Vercel, so the catalogue
kept updating during the outage. The manual `/api/sync` route was removed in
December 2026 (a backfill exceeded Workers Free CPU limits); run backfills through
the Supabase Edge Function.

## Rollback

`npx wrangler rollback` restores the previous Worker version. Every deploy is
kept as a version under Workers → openbid → Deployments.
