# OpenBids

OpenBids helps supplier bid teams discover South African public tenders, save
opportunities and track bids through their lifecycle. This repository is the
current Next.js application. The UI is built with official `shadcn/ui`
components and tender data is served from Supabase.

OpenBids runs on Cloudflare Workers through the OpenNext adapter, with Supabase
for the database, authentication and tender sync. Hosting moved from Vercel in
November 2026 after the Hobby plan's CPU allowance paused production. See
[Cloudflare deployment](docs/cloudflare-deployment.md) for hosting, limits,
secrets and DNS, and the [stack audit](docs/stack-audit-2026-11-29.md) for what
runs where, production measurements and open follow-ups.

## Supabase Setup

1. Create or select the Supabase project for this app.
2. Apply `supabase/migrations/20260513193000_create_tender_catalog.sql`.
3. Copy `.env.example` to `.env.local` and set:

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SERVICE_ROLE_KEY=
ETENDERS_SYNC_SECRET=
```

The migration enables RLS on all public tables and grants public read-only access to tender listings, documents, and sync status.

## Initial Sync

Imports run only through the `sync-tenders` Supabase Edge Function. For a
backfill or recovery run, invoke it with `{"mode":"range","dateFrom":"YYYY-MM-DD","dateTo":"YYYY-MM-DD"}`
and the `x-sync-secret` header, in windows small enough to finish within the
Edge Function timeout. The former `/api/sync` route on the web app was removed in
December 2026: a backfill exceeded the Workers Free CPU limit, and it duplicated
the Edge Function importer.

## Automatic Refresh

The production data path is Supabase-native:

1. `sync-tenders` Edge Function supports both a rolling recent refresh and explicit date-range refreshes against the OCDS API, and refreshes every release in each covered window so early closures are reflected too.
2. Supabase Cron keeps production data fresh with two jobs:
   - `sync-tenders-recent-refresh` runs every 6 hours and refreshes yesterday through today so the public listing has a current successful sync.
   - `sync-tenders-open-horizon-rotating` runs every 30 minutes and reconciles one 2-day window at a time from the oldest still-open tender through today, avoiding the timeout-prone morning fan-out.
3. The listing page reads recent successful and failed syncs from Supabase. It warns when the latest successful run is older than 26 hours or when a failed date range has not yet been covered by a later successful run.

Both import paths retain distinct complete OCDS and portal snapshots for later analysis.
Apply the ingestion migration before deploying the updated importers. See the
[API audit and rollout plan](docs/etenders-ingestion.md) for storage, reliability,
coverage limits, validation, and staging/production deployment order.

## Development

Customer authentication setup, migration, provider prerequisites, and verification
limitations are documented in [docs/authentication.md](docs/authentication.md).

```bash
npm run dev
```

Open `http://localhost:3000`.

To run the production Worker locally in Cloudflare's runtime, use `npm run preview`
(http://localhost:8787). Production deploys run from `main` through GitHub Actions.
