import Link from "next/link"
import { notFound } from "next/navigation"
import { IconArrowRight, IconChecklist, IconExternalLink, IconFileSearch } from "@tabler/icons-react"
import { ListingFilterIsland, MobileListingControls } from "@/components/listing-filter-island"
import { SeoBreadcrumbs } from "@/components/seo-breadcrumbs"
import { CollectionMark } from "@/components/tender-collection-mark"
import { PublicFooter } from "@/components/public-footer"
import { TenderListItem, TenderResultList } from "@/components/tender-list-item"
import { Badge } from "@/components/ui/badge"
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription } from "@/components/ui/empty"
import { Separator } from "@/components/ui/separator"
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import {
  findCollection,
  collectionPath,
  collectionPageHref,
  TENDER_COLLECTIONS,
  type TenderCollection,
} from "@/lib/tenders/directory"
import { getCollectionListing } from "@/lib/tenders/directory-query"
import { buildTenderPath } from "@/lib/tenders/format"
import { parseListingSearchParams } from "@/lib/tenders/navigation"
import type { ListingSearchParams } from "@/lib/tenders/types"
import { absoluteUrl, pageMetadata, stringifyJsonLd } from "@/lib/seo"

export type CollectionProps = {
  params: Promise<{ slug: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function readPage(raw: string | string[] | undefined) {
  if (raw === undefined) return 1
  if (typeof raw !== "string" || !/^[1-9]\d{0,3}$/.test(raw) || Number(raw) > 4000) notFound()
  return Number(raw)
}

export async function collectionMetadata(kind: string, props: CollectionProps) {
  const { slug } = await props.params
  const collection = findCollection(kind, slug)
  if (!collection) notFound()
  const page = readPage((await props.searchParams).page)
  const listing = await getCollectionListing(kind, slug, page)
  if (page > 1 && page > listing.pageCount) notFound()
  return pageMetadata(
    `${collection.title}${page > 1 ? ` – Page ${page}` : ""}`,
    collection.description,
    collectionPageHref(collection, page)
  )
}

export async function TenderCollectionPage({ kind, ...props }: CollectionProps & { kind: string }) {
  const { slug } = await props.params
  const collection = findCollection(kind, slug)
  if (!collection) notFound()
  const page = readPage((await props.searchParams).page)
  const listing = await getCollectionListing(kind, slug, page)
  const renderedAt = new Date()
  if (page > 1 && page > listing.pageCount) notFound()
  const path = collectionPath(collection)
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": absoluteUrl(collectionPageHref(collection, page)),
    name: collection.title,
    description: collection.description,
    url: absoluteUrl(collectionPageHref(collection, page)),
    isPartOf: { "@id": `${absoluteUrl("/")}#website` },
    mainEntity: {
      "@type": "ItemList",
      itemListElement: listing.items.map((tender, index) => ({
        "@type": "ListItem",
        position: (page - 1) * 12 + index + 1,
        url: absoluteUrl(tender.detail_path || buildTenderPath(tender.ocid)),
        name: tender.bid_description || tender.title_snippet || tender.title || tender.tender_no,
      })),
    },
  }
  const related = TENDER_COLLECTIONS.filter((item) => item.kind !== collection.kind).slice(0, 4)
  const filters = collectionFilters(collection)
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: stringifyJsonLd(jsonLd) }}
      />
      <header className="border-b">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-6 md:px-6 md:py-8">
          <SeoBreadcrumbs
            items={[
              { name: "Discover", path: "/" },
              { name: "Browse tenders", path: "/tenders" },
              { name: collection.name, path },
            ]}
          />
          <div className="flex items-start gap-4">
            <CollectionMark collection={collection} size="lg" className="mt-0.5 hidden sm:flex" />
            <div className="flex min-w-0 flex-col gap-2">
              <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{collection.title}</h1>
              <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
                {collection.description}
              </p>
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                <Badge
                  variant="secondary"
                  className="bg-primary/10 text-primary tabular-nums dark:bg-primary/30 dark:text-chart-1"
                >
                  {listing.totalCount.toLocaleString("en-ZA")} open{" "}
                  {listing.totalCount === 1 ? "notice" : "notices"}
                </Badge>
                {collection.kind !== "buyer" ? (
                  <span className="tabular-nums">
                    {listing.buyerCount.toLocaleString("en-ZA")}{" "}
                    {listing.buyerCount === 1 ? "buyer" : "buyers"}
                  </span>
                ) : null}
                {collection.kind !== "buyer" ? <span aria-hidden="true">·</span> : null}
                <span>Closing soonest</span>
              </p>
            </div>
          </div>
        </div>
      </header>
      <main className="mx-auto grid w-full max-w-7xl gap-4 px-4 py-5 md:px-6 lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start lg:gap-8 lg:py-6">
        <div className="sticky top-12 z-20 bg-background/95 py-1.5 backdrop-blur lg:hidden">
          <MobileListingControls filters={filters} />
        </div>
        <aside
          aria-label="Tender filters"
          className="hidden lg:sticky lg:top-16 lg:block lg:self-start"
        >
          <ListingFilterIsland filters={filters} />
        </aside>
        <div className="flex min-w-0 flex-col gap-6">
          {listing.items.length ? (
            <TenderResultList label="Open tender notices">
              {listing.items.map((tender, index) => (
                <TenderListItem
                  key={tender.ocid}
                  detailUrl={tender.detail_path || buildTenderPath(tender.ocid)}
                  title={tender.bid_description || tender.title_snippet || tender.title}
                  buyer={tender.buyer_name || tender.department}
                  province={tender.province}
                  industry={tender.industry}
                  tenderNumber={tender.tender_no}
                  closingDate={tender.closing_at}
                  renderedAt={renderedAt}
                  documentsCount={tender.documents_count}
                  analytics={{ activeFilterCount: 1, page, position: index + 1 }}
                />
              ))}
            </TenderResultList>
          ) : (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <IconFileSearch />
                </EmptyMedia>
                <EmptyTitle>No current notices in this collection</EmptyTitle>
                <EmptyDescription>
                  New notices appear as the source is synchronized. Browse other collections or
                  search all open tenders.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
          {listing.pageCount > 1 ? (
            <Pagination>
              <PaginationContent>
                {page > 1 ? (
                  <PaginationItem>
                    <PaginationPrevious href={collectionPageHref(collection, page - 1)} />
                  </PaginationItem>
                ) : null}
                {Array.from(
                  { length: Math.min(5, listing.pageCount) },
                  (_, index) => Math.max(1, Math.min(page - 2, listing.pageCount - 4)) + index
                ).map((number) => (
                  <PaginationItem key={number}>
                    <PaginationLink
                      href={collectionPageHref(collection, number)}
                      isActive={number === page}
                    >
                      {number}
                    </PaginationLink>
                  </PaginationItem>
                ))}
                {page < listing.pageCount ? (
                  <PaginationItem>
                    <PaginationNext href={collectionPageHref(collection, page + 1)} />
                  </PaginationItem>
                ) : null}
              </PaginationContent>
            </Pagination>
          ) : null}
          <Separator />
          <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_17rem]">
            <section aria-labelledby="collection-guidance" className="flex max-w-prose flex-col gap-2 text-sm leading-6">
              <h2 id="collection-guidance" className="flex items-center gap-2.5 font-semibold">
                <span className="flex size-6 items-center justify-center rounded-md bg-primary/10 text-primary dark:bg-primary/30 dark:text-chart-1">
                  <IconChecklist aria-hidden="true" className="size-3.5" />
                </span>
                Before you respond
              </h2>
              <p>{collection.guidance}</p>
              <p className="text-muted-foreground">
                OpenBids is independent of the buyer. The official tender documents and amendments
                control the requirements.{" "}
                <Link className="underline underline-offset-4 hover:text-primary dark:hover:text-chart-1" href="/about">
                  Read about our sources and coverage
                </Link>
                .
              </p>
              <ul className="flex flex-col gap-1.5 pt-1">
                {collection.officialUrl ? (
                  <li>
                    <a
                      href={collection.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-medium text-primary underline-offset-4 hover:underline dark:text-chart-1"
                    >
                      Visit {collection.name}’s official website
                      <IconExternalLink aria-hidden="true" className="size-3.5" />
                    </a>
                  </li>
                ) : null}
                <li>
                  <Link
                    className="inline-flex items-center gap-1.5 font-medium text-primary underline-offset-4 hover:underline dark:text-chart-1"
                    href="/guides/tender-response-checklist"
                  >
                    Use the tender response checklist
                    <IconArrowRight aria-hidden="true" className="size-3.5" />
                  </Link>
                </li>
              </ul>
            </section>
            <nav aria-labelledby="related-collections" className="flex flex-col gap-2">
              <h2 id="related-collections" className="text-xs font-medium text-muted-foreground">
                Related collections
              </h2>
              <ul className="flex flex-col">
                {related.map((item) => (
                  <li key={collectionPath(item)}>
                    <Link
                      href={collectionPath(item)}
                      className="group flex items-center gap-2.5 rounded-md px-2 py-1.5 -mx-2 text-sm transition-colors hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                    >
                      <CollectionMark collection={item} size="sm" />
                      <span className="min-w-0 flex-1">{item.name} tenders</span>
                      <IconArrowRight
                        aria-hidden="true"
                        className="size-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </div>
      </main>
      <PublicFooter />
    </>
  )
}

/**
 * The Discover filters that best match a collection, so visitors can keep
 * filtering from where they landed. Submitting continues on Discover.
 */
function collectionFilters(collection: TenderCollection): ListingSearchParams {
  return parseListingSearchParams({
    region: collection.province,
    industry: collection.topic === "information-technology" ? "ict" : undefined,
    q: collection.topic === "marketing" ? "marketing" : undefined,
    buyer: collection.buyers?.[0],
  })
}
