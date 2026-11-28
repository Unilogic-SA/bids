# Goldfish Annotated Review Report

**Status:** Round 1 recorded; findings were not applied because the rewrite was shelved.

**Target:** `docs/rewrite/direction.md` (`full file`, lines 1-210)
**Round:** 1
**Reviewers:** `codebase_details` (re-implementation standard), `zoom_out` (zoom-out standard), `design_critic` (Heilmeier standard), `comprehension` (persona only)

## Reviewer Status

| Reviewer | Status | Raw findings |
| --- | --- | --- |
| `codebase_details` | completed | 1 Blocker, 7 Major, 4 Nit |
| `zoom_out` | completed | 1 Blocker, 7 Major, 3 Nit |
| `design_critic` | completed | 2 Blocker, 8 Major, 4 Nit |
| `comprehension` | completed | 0 Blocker, 5 Major, 8 Nit |

Overlapping findings were merged. After merging there are 26 issues: 3 Blocker, 15 Major, 8 Nit.
Round 1 is **not clean**: it has unsettled Blocker and Major findings.

## Summary of AI suggestions

| Suggestion | Count | Issues |
| --- | --- | --- |
| ESCALATE (needs the owner's knowledge or decision) | 4 | 1, 4, 8, 9 |
| PROPOSE FIX | 20 | 2, 3, 5–7, 10–24 |
| DECLINE | 2 | 25, 26 |
| CONTEST | 0 | — |

---

## Prioritized Findings & AI Suggestions

### [Issue 1] [`zoom_out`, `design_critic`, `comprehension`, `codebase_details`] - Severity: Blocker
*   **Affected Scope:** [Lines 103, 152](direction.md#L103-L152) (§4 Database row, §6 Neon CU-hours row), against §1.3 Goal 2 and §2 failure-mode constraint
*   **Discrepancy Description:** §6 says that if Neon's 100 CU-hours run out, "the database suspends until the monthly reset". That is the month-long outage that Goal 2 and §2 forbid. At 0.25 CU, 100 CU-hours is about 400 active hours against a 720-hour month. A sync every 30 minutes wakes compute 48 times a day, which is at least 4 hours a day with a 5-minute suspend delay, or about 30 CU-hours a month. Cache misses (per-data-centre cache, crawlers, uncached workspace pages) could take the total over the cap.
*   **Rationale:** The chosen database may bring back the failure mode the rewrite exists to remove. `zoom_out` adds that the document never says why Supabase is being replaced: none of the causes in §1.2 involve Supabase. Leaving it also creates open decisions 5 and 6 and means porting 46 RLS statements and about 19 `.rpc(` call sites.
*   ***AI Suggestion:*** ESCALATE
*   ***Justification:*** The finding is valid, but the remedy is an owner decision. The reason for choosing Neon (the owner's preference for Neon and Neon Auth) is not in any file the reviewers could read. The options are:
    (a) Keep Neon. Add a CU-hour budget, sync less often, and serve public reads entirely from cache. Record the residual risk as accepted.
    (b) Keep Supabase Postgres and Auth, and limit the rewrite to hosting, framework and caching. The current database is 363 MB against Supabase Free's 500 MB, and less once the raw JSON is trimmed. Supabase Free has no compute-hour cap, but it pauses projects after 7 days of inactivity. The 30-minute sync prevents that.
    (c) Another option the owner prefers.
*   ***Proposed Edit:*** Once the owner decides, rewrite the §4 Database and Authentication rows and the §6 Neon row to match. Either record the Neon rationale and a CU-hour budget, or switch the rows to Supabase.

### [Issue 2] [`design_critic`, `zoom_out`, `comprehension`] - Severity: Blocker
*   **Affected Scope:** [Lines 101-102, 150](direction.md#L101-L150) (§4 Hosting and Edge cache rows, §6 first row)
*   **Discrepancy Description:** The mitigation for the 100,000 requests a day is to "cache public pages at the edge" with the Cache API. The Cache API runs inside the Worker, so every cache hit still counts as a Worker request. It saves CPU and database load, not requests. PDF previews add one Worker request for every range chunk.
*   **Rationale:** The crawler load blamed for the Vercel outage is the exact scenario this mitigation fails to cover.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid. Workers run before Cloudflare's cache, so a cached page is still an invocation. Only requests served from static assets avoid one.
*   ***Proposed Edit:***
    *   Location: §4 Edge cache row; §6 requests row
    *   Change: State that the Cache API reduces CPU and database wake-ups, not request count. List what does reduce requests:
        *   static assets for the app shell and JS;
        *   a sitemap limited to open, indexable tenders;
        *   Cloudflare crawler controls (verified-bot rules, rate limiting) that don't block search indexing;
        *   PDF caching that serves ranges from a cached full response (see Issue 6).

        Add that the daily request volume is unknown until the Vercel usage breakdown is read (Issue 9), and that confirming it is a prerequisite.

### [Issue 3] [`codebase_details`] - Severity: Blocker
*   **Affected Scope:** [Lines 34-37](direction.md#L34-L37) (§1.2), line 85
*   **Discrepancy Description:** The document says the sitemap invites crawlers to about 23,600 pages, the total row count. `getTenderSitemapItems` (`src/lib/tenders/query.ts`) selects only tenders with `derived_status` of `open` or `closing_today` and `closing_at >= getAvailabilityCutoff()`. `sitemap.ts` then filters with `isTenderIndexable` (`src/lib/seo.ts`). The sitemap also pages through Supabase in batches of 500 (`collectSitemapBatches`) on every request.
*   **Rationale:** The figure is wrong, and it overstates the crawler explanation.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid; the code shows the subset.
*   ***Proposed Edit:***
    *   Location: §1.2 first bullet
    *   Change: Replace "roughly 23,600 uncached, server-rendered pages" with "every open, indexable tender (a subset of the roughly 23,600 tenders, filtered by `getTenderSitemapItems` and `isTenderIndexable`)". Add that generating the sitemap itself reads the catalogue in batches of 500 on every request.

### [Issue 4] [`zoom_out`, `design_critic`] - Severity: Major
*   **Affected Scope:** [Lines 107, 142-144](direction.md#L107) (§4 Raw source data row, §5), against §2
*   **Discrepancy Description:** Enabling R2 requires a payment method on the account, and usage beyond the free tier is billed. It does not fail closed. That conflicts with the "no silent overage billing" constraint. R2 exists only to keep raw OCDS JSON out of Postgres.
*   **Rationale:** It adds a billing exposure and one more service to track.
*   ***AI Suggestion:*** ESCALATE
*   ***Justification:*** Valid. Dropping R2 is simple, but where the raw payloads go depends on whether the owner needs raw OCDS history at all. That is tied to open decision 1 and isn't recorded anywhere the reviewers could read.
*   ***Proposed Edit:*** Remove R2 from §4 and §6. Make open decision 1 cover raw-data retention: drop raw payloads after normalising them, keep only the latest raw payload per tender, or archive compressed snapshots to a store that fails closed. Keep the §5 note that document storage in R2 is a paid-tier option for later.

### [Issue 5] [`zoom_out`, `design_critic`] - Severity: Major
*   **Affected Scope:** [Lines 12-49, 187-188](direction.md#L12-L49) (§1, open decision 7)
*   **Discrepancy Description:** The document doesn't weigh the smaller alternatives: fixing in place on Vercel (drop `force-dynamic`, narrow the proxy matcher, cache the sitemap), or moving only the host (Next.js on Cloudflare via OpenNext). It treats confirming the Vercel cause as something to settle "during" planning rather than before.
*   **Rationale:** This is Heilmeier's "New Approach" question: why will this approach succeed when smaller ones were not chosen?
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid. Both alternatives were discussed with the owner and set aside, but the reasons aren't recorded. Fixing in place keeps the Vercel failure mode (the deployment disabled for the rest of the cycle). OpenNext keeps a heavy Next.js bundle near the Workers Free size and CPU limits, and the owner chose TanStack Start.
*   ***Proposed Edit:***
    *   Location: new §1.4 "Alternatives considered"
    *   Change: Add the two alternatives and why each was set aside. Move decision 7 to a "Prerequisites" list ahead of migration planning.

### [Issue 6] [`design_critic`, `codebase_details`] - Severity: Major
*   **Affected Scope:** [Lines 124-137](direction.md#L124-L137) (§5)
*   **Discrepancy Description:** The preview route forwards `Range` and returns 206. The Workers Cache API cannot store a 206 response, so a straight port caches nothing for range-loaded PDFs. The route's contract (host allow-list, 400/415/502/504 responses, headers, 15 s timeout) is not recorded. The preview table also leaves out direct-frame types (csv, html, txt, json, xml) and the "Download required" fallback. Downloads are not host-restricted.
*   **Rationale:** "Keep the current behaviour" has to be a complete contract to port.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid; this is in `route.ts` and `tender-documents.tsx`.
*   ***Proposed Edit:***
    *   Location: §5
    *   Change: Complete the table. Add a "Preview route contract" list. State the caching method: fetch the full file without `Range`, store the 200 response, and answer range requests from the cached copy. Keep the host and path allow-list so the route cannot act as an open proxy.

### [Issue 7] [`codebase_details`] - Severity: Major
*   **Affected Scope:** [Lines 38-41](direction.md#L38-L41) (§1.2 "Middleware runs on public routes")
*   **Discrepancy Description:** The proxy sets `Cache-Control: private, no-store` on every matched response, including `/` and `/tenders/*` (`createNoStoreResponse` in `src/proxy.ts`). The CDN therefore cannot cache public tender pages at all. Invitation pages also get `Referrer-Policy: no-referrer` and `X-Robots-Tag: noindex, nofollow`.
*   **Rationale:** This is probably the clearest code-level reason public pages are never cached. The new design must not carry the no-store policy over to public pages.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid.
*   ***Proposed Edit:*** Add the header behaviour to the §1.2 bullet. Rename the bullet "The proxy (Next.js 16's name for middleware) runs on public routes and disables caching" (this also covers comprehension Nit 9).

### [Issue 8] [`zoom_out`] - Severity: Major
*   **Affected Scope:** [Line 99](direction.md#L99) (§4 API row)
*   **Discrepancy Description:** Hono is a second router inside the same Worker as TanStack Start, which already has server routes and server functions. That means duplicated auth, caching and error handling for a one-person team, unless a concrete need is named. Today there are six API route handlers.
*   **Rationale:** YAGNI cost.
*   ***AI Suggestion:*** ESCALATE
*   ***Justification:*** The owner chose Hono explicitly. The reason (a standalone API that future apps in the planned ecosystem can call) was given in conversation, not in any file. The owner should confirm whether to keep Hono now or add it when a second consumer exists.
*   ***Proposed Edit:*** If Hono stays, record the reason in the API row and note the duplication cost. Otherwise use TanStack Start server routes and list Hono under "later".

### [Issue 9] [`comprehension`, `zoom_out`, `design_critic`] - Severity: Major
*   **Affected Scope:** [Lines 23-24, 187](direction.md#L23-L24) (§1.1, open decision 7)
*   **Discrepancy Description:** The Vercel plan and the limit that was reached are not named, so the reader can't check which limits apply or size the new request budget.
*   **Rationale:** The quota budgets in §6 depend on it.
*   ***AI Suggestion:*** ESCALATE
*   ***Justification:*** Only the owner's Vercel dashboard has this. The screenshot mentioned earlier never arrived.
*   ***Proposed Edit:*** Once known, name the plan, the metric and the reported usage in §1.1.

### [Issue 10] [`design_critic`, `comprehension`] - Severity: Major
*   **Affected Scope:** [Lines 51-59](direction.md#L51-L59) (§1.3), whole document
*   **Discrepancy Description:** Heilmeier's metrics and exams are missing. "Fast" has no target, there are no checks that would reject the stack, there's no timeline statement, and "$0" is asserted without a budget for each service.
*   **Rationale:** Required by the standard.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid. Detailed timelines belong in the migration plan, but the direction should still say how success will be checked.
*   ***Proposed Edit:*** Give Goal 1 proposed targets, marked as proposals to confirm: for example, a cached tender page with a time to first byte under 300 ms from South Africa, and Largest Contentful Paint under 2.5 s at the 75th percentile on mobile. Add a §1.5 "Checks before committing" list:
    1. Read the Vercel usage breakdown.
    2. Prototype the heaviest tender page and directory page on a Free-plan Worker and record CPU time (under 10 ms).
    3. Project monthly database compute against its limit.
    4. Estimate daily Worker requests.

    State that the timeline is deferred to the migration plan.

### [Issue 11] [`design_critic`] - Severity: Major
*   **Affected Scope:** [Lines 98, 101, 151](direction.md#L98) (§4, §6 CPU row)
*   **Discrepancy Description:** Nothing backs the claim that server-rendering tender and directory pages with TanStack Start and React fits in 10 ms of CPU. A failure shows up as error 1102 on the pages that matter most.
*   **Rationale:** This is an unproven assumption on the critical path.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid. It's covered by check 2 in Issue 10.
*   ***Proposed Edit:*** In the §6 CPU row, state that the limit is unproven until check 2 passes. Name a fallback: serve list and directory pages from cached JSON with lighter rendering.

### [Issue 12] [`design_critic`, `comprehension`] - Severity: Major
*   **Affected Scope:** [Lines 53, 83-84, 101, 103](direction.md#L53) (Goal 1, §3, §4)
*   **Discrepancy Description:** Workers run near South African users, but the database sits in an unspecified EU region. Every uncached render or workspace call makes round trips of about 150–200 ms each, so uncached requests may be slower than today's `dub1` plus `eu-west-1` pairing.
*   **Rationale:** This puts Goal 1 at risk.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid. The provider has no African region.
*   ***Proposed Edit:*** In §4, state that the database region is the EU region closest to South Africa, to be chosen at setup because there is no African region. Add the latency levers: edge cache for public reads, one query per request where possible, and Smart Placement for database-heavy routes.

### [Issue 13] [`codebase_details`, `zoom_out`, `design_critic`, `comprehension`] - Severity: Major
*   **Affected Scope:** [Lines 90, 106](direction.md#L90) (§3 Ingestion, §4 Tender sync)
*   **Discrepancy Description:** The current sync has two schedules, and the target describes only one:
    *   the 6-hourly recent refresh, which keeps the 26-hour freshness warning satisfied;
    *   a rotating 2-day window run at :20 and :50, chosen by `floor(epoch/1800) mod window_count`.

    Both use `mode: 'range'`, `pageSize 20000`, `maxPages 20` and a 120 s timeout, and runs older than 10 minutes are marked `abandoned`. The manual `/api/sync` route (`backfill`, `daily`, `range` modes) is also missing. For GitHub Actions, the document doesn't say:
    *   that free unlimited minutes need a public repository;
    *   that scheduled workflows are disabled after 60 days without activity;
    *   that database credentials become GitHub secrets.
*   **Rationale:** The replacement has to preserve coverage.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid; see `20260602110304_stabilize_tender_sync_cron.sql` and `src/app/api/sync/route.ts`.
*   ***Proposed Edit:*** Document both schedules and the manual entry point in §3. In §4, state that the workflow keeps both modes. Add GitHub Actions risks to §6, with the existing 26-hour freshness warning as the alert. Tie the public-repository requirement to open decision 4.

### [Issue 14] [`codebase_details`, `comprehension`] - Severity: Major
*   **Affected Scope:** [Lines 86, 153](direction.md#L86) (§3 Search, §6)
*   **Discrepancy Description:** The latest `search_open_tenders` (`20261009110714_exclude_tender_instruction_matches.sql`) uses only `search_vector_v3`. Both `search_vector` and `search_vector_v2`, with their indexes, are unused by code. The function signature to port isn't named.
*   **Rationale:** This is a correctness detail for the port and for storage trimming.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid.
*   ***Proposed Edit:*** In §3, state that `search_vector_v3` is the live column and v1 and v2 are kept only for rollback. In §6, change the text to "drop `search_vector` and `search_vector_v2` and their indexes". Name `search_open_tenders(p_query, p_province, p_buyer, p_industries, p_tender_types, p_sort, p_limit, p_offset)` in §7.

### [Issue 15] [`zoom_out`, `codebase_details`] - Severity: Major
*   **Affected Scope:** [Lines 161-168, 184-186](direction.md#L161-L168) (§7, open decision 6)
*   **Discrepancy Description:** Much of the workspace behaviour lives in Postgres, not in `src/lib/workspace/`:
    *   SQL functions: `save_workspace_bid`, `update_workspace_bid` (with an optimistic version check), `delete_workspace_bid`, `list_workspace_bids`;
    *   the trigger `app_private.guard_workspace_bid` and `app_private.workspace_customer_verified()`;
    *   RLS policies.

    "Later search migrations" is vague. The admin area and its allowlist aren't mentioned.
*   **Rationale:** Without this, the migration plan would underestimate open decision 6.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid; see `20261012112923_bid_workspace.sql`, `20261015124223_shared_workspaces.sql`, and the `20260606172*` admin migrations.
*   ***Proposed Edit:*** In §7, add "Postgres functions, triggers and RLS policies" as carried-over assets, naming the migrations. Name the three search migrations. Add the admin allowlist. Expand open decision 6 to cover functions and triggers.

### [Issue 16] [`zoom_out`, `codebase_details`] - Severity: Major
*   **Affected Scope:** [Lines 113, 168](direction.md#L113) (§4 Testing, §7)
*   **Discrepancy Description:** The existing tests use `node:test`, not Vitest. The database tests replay Supabase migrations in PGlite with Supabase roles, so they won't port unchanged.
*   **Rationale:** "Tests carry over" is misleading.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid; see the `package.json` test script and `*-database.test.ts`.
*   ***Proposed Edit:*** In §4, change the Testing row to "`node:test` (current runner) and Playwright". In §7, split out pure unit tests (they port) from PGlite database tests (they need a new harness).

### [Issue 17] [`codebase_details`] - Severity: Major
*   **Affected Scope:** [Lines 73, 92, 110](direction.md#L73) (§2, §3, §4 Analytics)
*   **Discrepancy Description:** The current analytics gate isn't documented. GA4 loads only with a measurement ID, only on measurement pages and only after explicit consent, with signals and ad personalisation disabled. Events are mirrored from `data-umami-event*` attributes without URLs or contact values. PostHog with session replay replaces all of this.
*   **Rationale:** This is a privacy behaviour to keep (South Africa's privacy law, POPIA).
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid; see `src/components/google-analytics.tsx`.
*   ***Proposed Edit:*** Add a constraint in §2: PostHog keeps the consent gate. Session replay masks inputs and runs only after consent. Events carry no URLs or contact values. Note the existing event names come from `data-umami-event` attributes.

### [Issue 18] [`design_critic`] - Severity: Major
*   **Affected Scope:** [Lines 146-154](direction.md#L146-L154) (§6)
*   **Discrepancy Description:** §6 covers only quotas. These risks are missing:
    *   losing search ranking at cut-over (URL parity, redirects);
    *   data loss during migration;
    *   authorisation gaps when moving off RLS;
    *   the admin area;
    *   PostHog limits;
    *   one person running five or more providers.
*   **Rationale:** Required by Heilmeier.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid.
*   ***Proposed Edit:*** Add §6.2 "Delivery risks" with these rows and short mitigations.

### [Issue 19] [`comprehension`] - Severity: Major
*   **Affected Scope:** Lines 85, 106, 107, 153, 161, 175
*   **Discrepancy Description:** "OCDS" is never expanded, and the document never says it is the etenders.gov.za data feed.
*   **Rationale:** It's the single data source.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** This is a comprehension gap, which egm-resolve says must not be contested.
*   ***Proposed Edit:*** At first use, write "Open Contracting Data Standard (OCDS) releases from the etenders.gov.za API (see [etenders-ingestion.md](../etenders-ingestion.md))".

### [Issue 20] [`comprehension`, all] - Severity: Major
*   **Affected Scope:** [Lines 103, 152](direction.md#L103) (§4, §6)
*   **Discrepancy Description:** "CU" is undefined, and the cap is stated two ways: "0.25–0.5 CU" and "0.25 CU".
*   **Rationale:** The monthly limit can't be checked.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid.
*   ***Proposed Edit:*** Define a compute unit (CU) at first use. Fix the cap at 0.25 CU and show the hours it buys (about 400 a month). This depends on Issue 1.

### [Issue 21] [`design_critic`, `codebase_details`] - Severity: Nit
*   **Affected Scope:** [Line 31](direction.md#L31) (§1.2)
*   **Discrepancy Description:** "Every public page" overstates the code. The 21 files include private and API routes, and `/tenders`, guides, about, privacy and terms are not `force-dynamic`.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid.
*   ***Proposed Edit:*** Change to "The home, tender detail and directory pages render on a function for every request", and say the 21 files include authenticated and API routes.

### [Issue 22] [`design_critic`] - Severity: Nit
*   **Affected Scope:** [Lines 139-142](direction.md#L139-L142) (§5)
*   **Discrepancy Description:** The document count behind the 13.6 GB estimate isn't stated, and the sample is heavy-tailed.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid; the count was about 8,100 documents.
*   ***Proposed Edit:*** Change to "about 8,100 documents on open tenders × 1.7 MB ≈ 13.6 GB; with a median of 0.6 MB the true total could be lower, but it is still likely above 10 GB".

### [Issue 23] [`design_critic`] - Severity: Nit
*   **Affected Scope:** [Lines 105, 109](direction.md#L105) (§4 Authentication, Email)
*   **Discrepancy Description:** "Neon Auth uses Resend as its sender" hasn't been verified for the Free plan. Auth emails would be what fails at Resend's 100-a-day cap.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid.
*   ***Proposed Edit:*** Mark the Resend sender as "to verify". Note that password-reset and verification emails share the 100-a-day cap.

### [Issue 24] [`comprehension`, `codebase_details`] - Severity: Nit
*   **Affected Scope:** Lines 3, 36, 89, 166, 190-210
*   **Discrepancy Description:** Several terms aren't explained:
    *   "the owner" (role);
    *   "indexable tender";
    *   "workspace";
    *   "skills", "MCP connector", "Context7" and "EGM".

    The user snapshot also leaves out `companies`, `company_memberships`, invitations and `workspace_activity_events`.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** These are comprehension gaps that a human reader needs filled.
*   ***Proposed Edit:*** Add a "Terms" line under the status note. Add one sentence each defining skills, MCP connectors and EGM in §9. List the account-related tables in §3.

### [Issue 25] [`zoom_out`] - Severity: Nit
*   **Affected Scope:** [Lines 190-210](direction.md#L190-L210) (§9)
*   **Discrepancy Description:** The skill and MCP inventory is operational setup, not direction, so it should move elsewhere.
*   ***AI Suggestion:*** DECLINE
*   ***Justification:*** The owner asked for tooling to be recorded with the direction because a one-person team relies on it. The section is short.

### [Issue 26] [`comprehension`] - Severity: Nit
*   **Affected Scope:** Line 69
*   **Discrepancy Description:** "First-party agent skills" is undefined jargon in §2.
*   ***AI Suggestion:*** DECLINE
*   ***Justification:*** Covered by the definitions added for Issue 24.
