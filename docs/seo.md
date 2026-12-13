# Public SEO operations

## Architecture and publication

The production canonical origin is `https://www.openbid.co.za`. Set
`NEXT_PUBLIC_SITE_URL` to that origin; ephemeral deployment URLs must never become
canonicals. Previews and local runs are noindex: the Worker sets it by host
(`*.workers.dev`, localhost), because previews run the production bundle and no
environment variable tells them apart. Public HTML is still allowed to remain
private/no-store because the session proxy owns its authentication boundary.
Only public notice data is cached, for 60 seconds; no cookie or workspace data
enters that cache. Collections query current deadlines directly.

`src/lib/tenders/directory.ts` is the deliberate publication registry: ten
source-region collections (nine provinces plus National), five subject collections
and the buyer page rule below. Unknown slugs do not create pages. Do not add
all possible intersections, city names or years. Before expanding, verify demand,
repeat inventory, relevance and unique utility. Keep established useful pages
when a collection temporarily has no open notices; do not switch indexing daily.

The subject classifier is deterministic SQL in versioned migrations. Its
expression index covers open/closing-today notices. **Any future change to the
immutable classifier must rebuild `tenders_seo_topics_open_idx` in the same
release**, otherwise existing entries may disagree with the new function.
Add negative fixtures for irrelevant incidental words and source misclassification.
Keep the query's array-containment operator so PostgreSQL can use the GIN index.

The October 2026 pilot reviewed all 20 initial marketing matches and 30+ IT matches.
This caught re-advertisement, seismometer and mislabeled traffic-camera matches;
regression fixtures and refined rules remove those errors. Province counts and
buyer identities were checked against the live public catalog. This is not a
claim of exhaustive coverage or permanent classification accuracy.

In December 2026 (migration `20261211220000`) construction, security and
cleaning joined IT and marketing, and the same migration rebuilt
`tenders_seo_topics_open_idx`. Construction uses six official classifications
plus building, civil, roads and sewer words; security uses the security
classification plus guarding, CCTV, alarm and access-control words, and leaves
out cyber and information security; cleaning uses cleaning, hygiene, sanitary and
pest-control words, and leaves out occupational hygiene surveys. A review of the
live feed found about 310 open construction, 60 security and 60 cleaning
notices, and caught medical surveillance, occupational hygiene and equipment
refurbishment matches, which the rules now leave out.
`src/lib/tenders/seo-topics-database.test.ts` holds the fixtures.

### Hub pages

Each province and subject hub has a heading in the words people search with
("Gauteng tenders", "Construction tenders"), a page title, and a hand-written
intro of one or two sentences that is also the meta description. Under the intro
the page says how many notices are open, in one plain sentence; there are no
count badges. Province hubs add one line of links to their main buyers: the
feed names in `mainBuyers`, picked by hand from each province's busiest buyers
in the last 12 months. A name only shows while its buyer page is indexable.
Review the list when buyers change.

### Buyer pages

A buyer gets an indexable page at `/tenders/buyer/{slug}` and a place in the
A to Z list at `/tenders/buyers` when it has **at least 5 notices open now or at
least 20 notices published in the last 12 months**. The rule is
`BUYER_PAGE_RULE` in `src/lib/tenders/directory.ts`; the counts come from
`public.public_buyer_activity()` (migration `20261211210000`), which reads an
index-only scan and stays around 10 ms. Its open count does not run the
award-notice check (too slow across all rows, and it does not change who passes);
the page itself lists notices through `browse_public_tenders`, which does.

- Buyers below the rule still have a page, but it is noindex, out of the sitemap
  and the A to Z list, and tender pages do not link to it.
- A buyer with nothing open keeps its page while its 12-month count holds, so
  pages do not switch indexing day to day.
- Feed names become one buyer through `BUYER_IDENTITIES`, a reviewed mapping:
  merge only names for the same organisation (for example "Airports Company of
  South Africa" and "... Limited"), never a parent and its division or
  subsidiary (Transnet National Ports Authority and Eskom's transmission company
  keep their own pages). Every other feed name becomes its own buyer with a slug
  made from the name. Mapped slugs keep the older URLs (`eskom`, `transnet`,
  `city-of-cape-town`, `sita`). Capitalised feed names are shown with ordinary
  capitals.
- A buyer page is the trail, the H1 "{Buyer} tenders", one sentence with the open
  count, the open notices as rows, and up to five notices that closed in the
  last 12 months (award notices left out).
- In December 2026 about 300 of roughly 700 feed names met the rule. They add
  to the sitemap alongside open notices; keep the total under the 45,000-notice
  budget below, and shard the sitemap before buyers and notices together get
  close to 50,000 URLs.

### Metadata in `<head>` for crawlers

Next.js streams metadata (title, description, canonical, robots) into the body
of dynamic pages, after the first bytes. Browsers and Google's renderer cope,
but Google's first HTML pass and AI search agents that do not run scripts may
not see a canonical in `<head>`. `htmlLimitedBots` in `next.config.ts` makes
Next.js block and render metadata in `<head>` for: Next's own default list, plus
Googlebot, Googlebot-Image, OAI-SearchBot, ChatGPT-User, PerplexityBot,
Perplexity-User, Claude-SearchBot and Claude-User. Do not replace it with a
match-everything pattern: people would lose streaming. The edge cache keeps a
separate copy for these crawlers (see `docs/cloudflare-deployment.md`).
`scripts/verify-seo.mjs` fetches with Google's real user agent and fails when
the title, description, robots or canonical is missing from `<head>`.

### Award and cancellation notices

Buyers publish award letters, regret letters and cancellations as open notices.
They are not invitations to bid, so `public.tender_is_outcome_notice(subject)`
(migrations `20261211170500` and `20261211173000`) hides them from directory
collections. It checks the description and the title. It is a
subject-wording rule with database fixtures for wording that must stay listed
("will be awarded as a multi-award bid", "from the date of award", "reserves the
right to cancel"). Discover search still lists them; the notice pages stay
reachable. This function is not part of the topic classifier, so changing it
does not require rebuilding `tenders_seo_topics_open_idx`.

### Discovery

In December 2026 Search Console reported several directory pages, including
`/tenders/buyer/eskom` and `/tenders/industry/information-technology`, as
unknown to Google, although the sitemap and `/tenders` linked them. Province
pages were known because tender pages link them in their breadcrumbs. More
links from tender pages to buyer pages and a site-wide footer directory are
the fix; request indexing for new hubs in Search Console after release.

### Guides

Guides live in `src/lib/tenders/guides.ts`. A guide that gives facts about a
registration or a form (CSD, tax compliance PIN, CIDB, SBD forms, B-BBEE
affidavit) opens with a two or three sentence `answer`, says what it costs and
how long it takes, and lists the official `sources` it was checked against with
a `checked` date, shown as "Checked on …" at the end of the page. Recheck those
sources and move the date when you change a fact, and have the owner read the
change before it goes live. Fees and processing times come from the official
page only; don't carry them over from older documents.

A guide may record a `serviceSlug` from the services catalogue, which makes that
service the guide's one closing button. Guides carry Article structured data only.

## Route policy

- Home and unfiltered pagination: index-eligible, self canonical, crawlable links.
- User search/filter states and alternate sort orders: noindex; normalize
  equivalent parameters. Never block pagination in robots.
- Curated collections and their valid pages: self canonical and index-eligible.
- Stable OCID detail URLs: retain existing paths. Notice metadata is subject-led;
  sparse records without a useful subject/buyer are noindex. Useful closed
  records remain available with their closed state and relevant open alternatives.
- Existing Discover `from` links retain their return-navigation behavior and clean
  canonicals. New directory and related-notice links use canonical URLs directly.
- Auth, admin, invitations, password and Workspace routes retain their exclusions
  and access controls. Robots is not an authorization mechanism.
- Unknown slugs and out-of-range collection pages use not-found. With a streaming
  boundary Next.js may return 200 plus noindex; verify the exclusion as well as
  status. Never return indexable empty success for an operational catalog error.

## Sitemap integrity

`getTenderSitemapItems` uses stable OCID keyset pagination with one request-time
availability cutoff. It reads until an empty batch, including when the API caps
batches below the requested size. It fails on non-advancing data, partial failure
or the 45,000-notice budget; add sharding before reaching that budget.

The sitemap contains canonical static resources, approved hubs and quality-eligible
open notices. Compare eligible database rows to returned unique notices at a
consistent cutoff; source changes during generation can explain small concurrent
count differences. Missing configuration/read failures must produce an error,
not a successful homepage-only sitemap. Investigate `seo_sitemap_empty_active_catalog`
and `seo_related_tenders_read_failed` logs.

Last-modified values use source modification/publication dates and, on detail
schema, recorded document publication/modification. Import, polling and download
timestamps do not impersonate content updates. Static pages omit invented lastmod.
No sitemap freshness is inferred from request time.

## Release checks

Run `npm ci`, `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`.
The database fixture verifies anonymous public reads, private-field omission,
invalid arguments and denied writes. Sitemap fixtures exceed the API's observed
1,000-row cap and exercise failure/overflow.

Run `SEO_VERIFY_BASE_URL=https://www.openbid.co.za node scripts/verify-seo.mjs`
after release. Override `SEO_MIN_SITEMAP_URLS` when a documented source change
justifies a different count. For an accessible Preview, set
`SEO_VERIFY_PREVIEW=1`; do not disable deployment protection for testing.

Render desktop/mobile, check long titles and navigation, and validate JSON-LD with
Schema Markup Validator and the applicable Rich Results Test. General
WebPage/CreativeWork markup does not promise a Google tender rich result.

The directory migrations are additive invoker functions and a public-data index;
existing RLS, accounts, workspaces and source data are untouched. Apply migrations
before deploying dependent routes. A code rollback can leave these additive
functions in place; do not drop catalog or workspace data as a rollback step.

## Search performance and next decisions

Optional `GOOGLE_SITE_VERIFICATION` and `BING_SITE_VERIFICATION` metadata support
webmaster ownership verification; tokens are intentionally public. DNS property
verification may already suffice. Submit `/sitemap.xml` from the verified
Search Console and Bing properties once account access is available. Do not use
the removed sitemap ping endpoints or the JobPosting Indexing API for tenders.

### Bing and IndexNow

Bing feeds ChatGPT search and Copilot, so it is worth the few minutes of setup.
Both steps are done by the site owner in a dashboard; no code change is needed.

1. **Cloudflare Crawler Hints.** In the Cloudflare dashboard for the
   openbid.co.za zone, open Caching, then Configuration, and turn on Crawler
   Hints. It is free. Cloudflare then tells IndexNow search engines (Bing,
   Yandex and others) when a cached page changes, so new and updated tender
   pages are picked up within hours. It was off on 11 December 2026, and the API
   token used by agents cannot change it.
2. **Bing Webmaster Tools.** Add `https://www.openbid.co.za`, either by
   importing the Search Console property or by setting `BING_SITE_VERIFICATION`
   to the token Bing gives and redeploying. Then submit
   `https://www.openbid.co.za/sitemap.xml` under Sitemaps and check that it shows
   as processed.

The home page and every other page carry sitewide `Organization` JSON-LD from
`src/app/layout.tsx` (name, URL and logo), which Bing and Google use for the
site's knowledge panel. Robots rules for AI crawlers stay as they are: training
crawlers blocked, search agents allowed.

Capture the last 28/90 days of impressions, clicks, CTR, average position and
Google-selected canonicals by page/query/device. Separate brand traffic,
evergreen collections and short-lived notices. Reassess cohorts after 3–4 weeks,
not after a few hours. Prioritize relevant pages in positions 8–20 and check
cannibalization before edits. Rankings, adoption and traffic gains are not
promised by this implementation.

Existing analytics retain consent/host/private-route restrictions. Approved
collection/guide paths receive normalized public measurement; arbitrary dynamic
segments, search text, return URLs and auth data are not exported to Google.
Umami/Google collection details remain governed by the separate analytics work.
Do not introduce another analytics vendor as a prerequisite for public SEO.

Measure relevant tender opens, document engagement and successful saves/signups
where the existing systems support attribution. Do not call a button click a
completed signup or upload private workspace/checklist information. Account
access, consent and referrer gaps limit a complete organic conversion census.

Potential follow-ups require evidence/access: validated category/province
intersections, more exact buyer profiles, a useful historical archive, field
Core Web Vitals, backlinks and reviewed original procurement insights. Outreach
requires explicit recipient instructions; no outreach is sent as part of rollout.

## Font delivery

Inter, Figtree and Geist Mono keep the existing CSS variables and weight ranges.
They are now bundled with `next/font/local`, avoiding Google network calls at
build time. Licensed WOFF2 subsets cover Latin, Latin Extended, African Latin
letters, punctuation and currencies; other scripts use browser font fallback.
Sources and OFL notices are in `src/app/fonts`. No runtime font service is added.
