import { PublicFooter } from "@/components/public-footer"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Suspense } from "react"
import { DiscoverResultsSkeleton } from "@/components/discover-skeleton"
import { IconFileSearch, IconLayoutGrid } from "@tabler/icons-react"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { IconX } from "@tabler/icons-react"
import { DiscoverSearch } from "@/components/discover-search"
import { SignedOutPrompt } from "@/components/signed-out-prompt"
import { Skeleton } from "@/components/ui/skeleton"
import { INDUSTRY_FILTERS, SORT_OPTIONS } from "@/lib/tenders/filters"
import { getCatalogPulse } from "@/lib/tenders/query"

import { ListingFilterIsland, MobileListingControls } from "@/components/listing-filter-island"
import { ListingResultCount } from "@/components/listing-result-count"
import { TenderListItem, TenderResultList } from "@/components/tender-list-item"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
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
  buildListingHref,
  buildTenderDetailHref,
  buildTenderResultId,
  parseListingSearchParams,
} from "@/lib/tenders/navigation"
import { getTenderListing } from "@/lib/tenders/query"
import { absoluteUrl, SITE_DESCRIPTION, SITE_NAME, stringifyJsonLd, pageMetadata } from "@/lib/seo"
import { TENDER_TYPE_FILTERS } from "@/lib/tenders/filters"
import { buildTenderPath } from "@/lib/tenders/format"
import type { TenderListingItem } from "@/lib/tenders/types"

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
      <header className="border-b bg-canvas">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 pt-7 pb-6 md:px-6 md:pt-12 md:pb-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="flex max-w-2xl flex-col gap-3">
              <h1 className="text-display">South African public tenders</h1>
              <p className="text-body text-muted-foreground">
                Every open tender from the National Treasury eTenders portal. Search, read the
                documents and track your bid through to submission.
              </p>
            </div>
            <Button asChild variant="outline" className="hidden w-fit bg-background md:inline-flex">
              <Link href="/tenders">
                <IconLayoutGrid data-icon="inline-start" />
                Browse by province, category or buyer
              </Link>
            </Button>
          </div>
          <DiscoverSearch key={buildListingHref(filters)} filters={filters} />
          <div className="flex flex-col gap-3">
            <Suspense fallback={<Skeleton className="h-5 w-72" />}>
              <CatalogPulse />
            </Suspense>
            <nav aria-label="Popular searches" className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs font-medium text-muted-foreground">Popular</span>
              {POPULAR_SEARCHES.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="inline-flex h-7 items-center rounded-full border bg-background px-3 text-[0.8125rem] transition-colors hover:border-foreground/20 hover:bg-muted"
                >
                  {item.label}
                </Link>
              ))}
              <Link
                href="/tenders"
                className="inline-flex h-7 items-center px-2 text-[0.8125rem] font-medium text-link underline-offset-4 hover:underline md:hidden"
              >
                Browse all
              </Link>
            </nav>
          </div>
        </div>
      </header>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: stringifyJsonLd(websiteJsonLd) }}
      />
      <main className="mx-auto grid w-full max-w-7xl gap-4 px-4 py-5 md:px-6 lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start lg:gap-8 lg:py-6">
        <div className="sticky top-12 z-20 bg-background/95 py-1.5 backdrop-blur lg:hidden">
          <MobileListingControls key={buildListingHref(filters)} filters={filters} />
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
      {activeFilterCount > 0 ? (
        <ListingResultCount isFiltered totalCount={listing.totalCount} />
      ) : null}
      <ActiveFilters filters={filters} />

      {listing.items.length > 0 ? (
        <TenderResultList label="Tender results">
          {listing.items.map((tender, index) => (
            <TenderListItem
              key={tender.ocid}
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
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <IconFileSearch />
              </EmptyMedia>
              <EmptyTitle>No tenders found</EmptyTitle>
              <EmptyDescription>No open tenders match the current filters.</EmptyDescription>
            </EmptyHeader>
            {activeFilterCount > 0 ? (
              <Button asChild variant="outline" size="sm">
                <Link href="/">Clear search and filters</Link>
              </Button>
            ) : null}
          </Empty>
      )}

      {listing.pageCount > 1 ? (
        <TenderPagination currentPage={page} filters={filters} pageCount={listing.pageCount} />
      ) : null}
      <SignedOutPrompt
        surface="discover"
        title="Track the bids you want to win"
        description="Save tenders to a free workspace and move each bid from reviewing to submitted, with its deadline and checklist alongside."
      />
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

const POPULAR_SEARCHES = [
  { label: "Construction", href: "/?industry=construction" },
  { label: "ICT", href: "/?industry=ict" },
  { label: "Security", href: "/?q=security" },
  { label: "Cleaning", href: "/?q=cleaning" },
  { label: "Gauteng", href: "/?region=Gauteng" },
  { label: "Western Cape", href: "/?region=Western+Cape" },
  { label: "RFQs", href: "/?type=rfq" },
]

async function CatalogPulse() {
  const pulse = await getCatalogPulse()
  if (!pulse) return null
  return (
    <p className="text-sm text-muted-foreground">
      <span className="font-semibold text-foreground tabular-nums">
        {pulse.open.toLocaleString("en-ZA")}
      </span>{" "}
      open tenders
      {pulse.publishedToday > 0 ? (
        <>
          {" · "}
          <Link
            className="font-medium text-foreground underline decoration-border underline-offset-[3px] hover:decoration-foreground/50"
            href="/?sort=published_at_desc"
          >
            <span className="tabular-nums">{pulse.publishedToday.toLocaleString("en-ZA")}</span>{" "}
            published in the last 24 hours
          </Link>
        </>
      ) : null}
    </p>
  )
}

// Applied filters as removable chips above the results.
function ActiveFilters({ filters }: { filters: ReturnType<typeof parseListingSearchParams> }) {
  const base = { ...filters, page: 1 }
  const chips = [
    filters.q ? { label: `“${filters.q}”`, href: buildListingHref(base, { q: undefined, sort: filters.sort === "relevance" ? undefined : filters.sort, sortExplicit: filters.sort !== "relevance" && filters.sortExplicit }) } : null,
    filters.region ? { label: filters.region, href: buildListingHref(base, { region: undefined }) } : null,
    filters.buyer ? { label: `Buyer: ${filters.buyer}`, href: buildListingHref(base, { buyer: undefined }) } : null,
    filters.industry
      ? {
          label: INDUSTRY_FILTERS.find((option) => option.value === filters.industry)?.label || filters.industry,
          href: buildListingHref(base, { industry: undefined }),
        }
      : null,
    filters.tenderType
      ? {
          label: TENDER_TYPE_FILTERS.find((option) => option.value === filters.tenderType)?.label || filters.tenderType,
          href: buildListingHref(base, { tenderType: undefined }),
        }
      : null,
    filters.sortExplicit && filters.sort !== (filters.q ? "relevance" : "closing_at_asc")
      ? {
          label: SORT_OPTIONS.find((option) => option.value === filters.sort)?.label || filters.sort,
          href: buildListingHref(base, { sortExplicit: false }),
        }
      : null,
  ].filter((chip) => chip !== null)
  if (!chips.length) return null
  return (
    <ul aria-label="Applied filters" className="-mt-1 flex flex-wrap items-center gap-1.5">
      {chips.map((chip) => (
        <li key={chip.href + chip.label}>
          <Link
            href={chip.href}
            aria-label={`Remove ${chip.label}`}
            className="inline-flex h-7 max-w-72 items-center gap-1 rounded-full border bg-card pr-2 pl-3 text-[0.8125rem] font-medium transition-colors hover:border-foreground/20 hover:bg-muted"
          >
            <span className="truncate">{chip.label}</span>
            <IconX aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
          </Link>
        </li>
      ))}
      {chips.length > 1 ? (
        <li>
          <Link href="/" className="px-2 text-[0.8125rem] font-medium text-link underline-offset-4 hover:underline">
            Clear all
          </Link>
        </li>
      ) : null}
    </ul>
  )
}
