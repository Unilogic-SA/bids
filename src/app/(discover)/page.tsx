import Link from "next/link"
import { cn } from "@/lib/utils"
import { PublicFooter } from "@/components/public-footer"
import { Suspense } from "react"
import { DiscoverResultsSkeleton } from "@/components/discover-skeleton"
import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { ListingFilterIsland, MobileListingControls } from "@/components/listing-filter-island"
import { ListingResultCount } from "@/components/listing-result-count"
import { TenderListItem, TenderResultList } from "@/components/tender-list-item"
import { renderTime } from "@/lib/render-time"
import { Button } from "@/components/ui/button"
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import {
  buildClearedListingHref,
  buildListingHref,
  buildTenderDetailHref,
  buildTenderResultId,
  getActiveListingFilters,
  parseListingSearchParams,
} from "@/lib/tenders/navigation"
import { getTenderListing } from "@/lib/tenders/query"
import { absoluteUrl, SITE_DESCRIPTION, SITE_NAME, stringifyJsonLd, pageMetadata } from "@/lib/seo"
import { TENDER_TYPE_FILTERS } from "@/lib/tenders/filters"
import { buildTenderPath } from "@/lib/tenders/format"
import type { TenderListingItem } from "@/lib/tenders/types"
import { copy } from "@/lib/content/copy"
import { PAGE_CONTAINER, PAGE_HEADER, PAGE_MAIN } from "@/components/page-header"

export const dynamic = "force-dynamic"

type HomeProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export async function generateMetadata({ searchParams }: HomeProps): Promise<Metadata> {
  const filters = parseListingSearchParams(await searchParams)
  const filtered = countActiveListingFilters(filters) > 0
  const canonicalFilters = { ...filters, sortExplicit: false }
  const canonical = buildListingHref(canonicalFilters)
  const title = filtered
    ? "Tender search results"
    : `South African public tenders${filters.page > 1 ? ` – Page ${filters.page}` : ""}`
  return pageMetadata(
    title,
    SITE_DESCRIPTION,
    canonical,
    !filtered && filters.sort === "closing_at_asc"
  )
}

export default async function Home({ searchParams }: HomeProps) {
  const rawSearchParams = await searchParams
  const filters = parseListingSearchParams(rawSearchParams)
  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${absoluteUrl("/")}#website`,
    name: SITE_NAME,
    publisher: {
      "@id": `${absoluteUrl("/")}#organization`,
      "@type": "Organization",
      name: SITE_NAME,
      url: absoluteUrl("/"),
      logo: absoluteUrl("/icon.svg"),
    },
    url: absoluteUrl("/"),
    description: SITE_DESCRIPTION,
    inLanguage: "en-ZA",
    potentialAction: {
      "@type": "SearchAction",
      target: `${absoluteUrl("/")}?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Signed-in people go straight to search and filters. The page HTML is
          shared by everyone (edge cache), so the intro is hidden with the
          `data-shell` hint set before first paint, not on the server. The
          heading stays for screen readers. */}
      <header className="[html[data-shell=app]_&]:sr-only">
        <div className={cn(PAGE_CONTAINER, PAGE_HEADER, "gap-2")}>
          <h1 className="text-xl font-semibold tracking-tight md:text-2xl">
            {copy("home.hero.heading")}
          </h1>
          <p className="max-w-2xl text-sm leading-6 text-muted-foreground [html[data-shell=app]_&]:hidden">
            {copy("home.hero.intro")}
          </p>
        </div>
      </header>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: stringifyJsonLd(websiteJsonLd) }}
      />
      <main className={cn(PAGE_CONTAINER, PAGE_MAIN, "grid gap-4 lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start lg:gap-8")}>
        <div className="sticky top-14 z-20 bg-background/95 py-1.5 backdrop-blur lg:hidden">
          <MobileListingControls key={buildListingHref(filters)} filters={filters} search />
        </div>

        <aside
          aria-label="Tender filters"
          className="hidden lg:sticky lg:top-16 lg:block lg:self-start"
        >
          <ListingFilterIsland key={buildListingHref(filters)} filters={filters} />
        </aside>

        <Suspense key={buildListingHref(filters)} fallback={<DiscoverResultsSkeleton />}>
          <TenderResults filters={filters} />
        </Suspense>
      </main>
      <PublicFooter />
    </div>
  )
}

async function TenderResults({
  filters,
}: {
  filters: ReturnType<typeof parseListingSearchParams>
}) {
  const page = filters.page
  const listing = await getTenderListing(filters)
  if (listing.resolvedPage !== page)
    redirect(buildListingHref({ ...filters, page: listing.resolvedPage }))
  const activeFilterCount = countActiveListingFilters(filters)
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <ListingResultCount
        activeFilters={getActiveListingFilters(filters)}
        clearHref={buildClearedListingHref(filters)}
        isFiltered={activeFilterCount > 0}
        timeZoneNote
        totalCount={listing.totalCount}
      />

      {listing.items.length > 0 ? (
        <TenderResultList label="Tender results">
          {listing.items.map((tender, index) => (
            <TenderListItem
              renderedAt={renderTime()}
              key={tender.ocid}
              ocid={tender.ocid}
              analytics={{
                activeFilterCount,
                page,
                position: index + 1,
              }}
              buyer={tender.buyer_name || tender.department}
              closingDate={tender.closing_at}
              detailUrl={buildTenderDetailHref(
                tender.detail_path || buildTenderPath(tender.ocid),
                filters,
                index + 1
              )}
              documentsCount={tender.documents_count}
              industry={tender.industry}
              isNew={tender.is_new}
              procurementType={formatProcurementType(tender)}
              publishedAt={tender.published_at}
              resultId={buildTenderResultId(index + 1)}
              province={tender.province}
              tenderNumber={tender.tender_no}
              title={tender.bid_description || tender.title_snippet || tender.title}
            />
          ))}
        </TenderResultList>
      ) : (
          <div className="flex flex-col items-start gap-3 rounded-xl bg-card px-4 py-6 ring-1 ring-border">
            <div className="flex flex-col gap-1">
              <h2 className="text-sm font-medium">No open tenders match these filters</h2>
              <p className="text-sm text-muted-foreground">
                Try another search, or clear the filters to see every open tender.
              </p>
            </div>
            <Button asChild size="sm" variant="outline">
              <Link
                data-umami-event="tender_filter_reset"
                data-umami-event-surface="empty_results"
                href={buildClearedListingHref(filters)}
              >
                Clear filters
              </Link>
            </Button>
          </div>
      )}

      {listing.pageCount > 1 ? (
        <TenderPagination currentPage={page} filters={filters} pageCount={listing.pageCount} />
      ) : null}
    </div>
  )
}

function formatProcurementType(tender: TenderListingItem) {
  const tenderType = tender.tender_type?.trim()
  if (!tenderType) return null

  return (
    TENDER_TYPE_FILTERS.find((option) => option.rawValues.some((value) => value === tenderType))
      ?.label || tenderType
  )
}

function TenderPagination({
  currentPage,
  filters,
  pageCount,
}: {
  currentPage: number
  filters: ReturnType<typeof parseListingSearchParams>
  pageCount: number
}) {
  const pages = getVisiblePages(currentPage, pageCount)
  const activeFilterCount = countActiveListingFilters(filters)

  return (
    <Pagination>
      <PaginationContent>
        {currentPage > 1 ? (
          <PaginationItem>
            <PaginationPrevious
              data-umami-event="tender_listing_page_change"
              data-umami-event-active-filters={String(activeFilterCount)}
              data-umami-event-direction="previous"
              data-umami-event-from-page={String(currentPage)}
              data-umami-event-to-page={String(currentPage - 1)}
              href={buildListingHref(filters, { page: currentPage - 1 })}
            />
          </PaginationItem>
        ) : null}

        {pages[0] > 1 ? (
          <>
            <PaginationItem>
              <PaginationLink
                data-umami-event="tender_listing_page_change"
                data-umami-event-active-filters={String(activeFilterCount)}
                data-umami-event-direction="jump"
                data-umami-event-from-page={String(currentPage)}
                data-umami-event-to-page="1"
                href={buildListingHref(filters, { page: 1 })}
              >
                1
              </PaginationLink>
            </PaginationItem>
            <PaginationItem>
              <PaginationEllipsis />
            </PaginationItem>
          </>
        ) : null}

        {pages.map((pageNumber) => (
          <PaginationItem key={pageNumber}>
            <PaginationLink
              data-umami-event="tender_listing_page_change"
              data-umami-event-active-filters={String(activeFilterCount)}
              data-umami-event-direction={pageNumber > currentPage ? "forward" : "back"}
              data-umami-event-from-page={String(currentPage)}
              data-umami-event-to-page={String(pageNumber)}
              href={buildListingHref(filters, { page: pageNumber })}
              isActive={pageNumber === currentPage}
            >
              {pageNumber}
            </PaginationLink>
          </PaginationItem>
        ))}

        {pages[pages.length - 1] < pageCount ? (
          <>
            <PaginationItem>
              <PaginationEllipsis />
            </PaginationItem>
            <PaginationItem>
              <PaginationLink
                data-umami-event="tender_listing_page_change"
                data-umami-event-active-filters={String(activeFilterCount)}
                data-umami-event-direction="jump"
                data-umami-event-from-page={String(currentPage)}
                data-umami-event-to-page={String(pageCount)}
                href={buildListingHref(filters, { page: pageCount })}
              >
                {pageCount}
              </PaginationLink>
            </PaginationItem>
          </>
        ) : null}

        {currentPage < pageCount ? (
          <PaginationItem>
            <PaginationNext
              data-umami-event="tender_listing_page_change"
              data-umami-event-active-filters={String(activeFilterCount)}
              data-umami-event-direction="next"
              data-umami-event-from-page={String(currentPage)}
              data-umami-event-to-page={String(currentPage + 1)}
              href={buildListingHref(filters, { page: currentPage + 1 })}
            />
          </PaginationItem>
        ) : null}
      </PaginationContent>
    </Pagination>
  )
}

function getVisiblePages(currentPage: number, pageCount: number) {
  const start = Math.max(1, currentPage - 2)
  const end = Math.min(pageCount, start + 4)
  const adjustedStart = Math.max(1, end - 4)

  return Array.from({ length: end - adjustedStart + 1 }, (_, index) => adjustedStart + index)
}

function countActiveListingFilters(filters: ReturnType<typeof parseListingSearchParams>) {
  return [filters.q, filters.region, filters.buyer, filters.industry, filters.tenderType].filter(
    Boolean
  ).length
}
