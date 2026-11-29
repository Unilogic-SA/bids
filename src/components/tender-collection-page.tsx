import Link from "next/link"
import { notFound } from "next/navigation"
import { SeoBreadcrumbs } from "@/components/seo-breadcrumbs"
import { PublicFooter } from "@/components/public-footer"
import { TenderListItem, TenderResultList } from "@/components/tender-list-item"
import { Button } from "@/components/ui/button"
import { Empty, EmptyHeader, EmptyTitle, EmptyDescription } from "@/components/ui/empty"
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
} from "@/lib/tenders/directory"
import { getCollectionListing } from "@/lib/tenders/directory-query"
import { buildTenderPath } from "@/lib/tenders/format"
import { absoluteUrl, pageMetadata, stringifyJsonLd } from "@/lib/seo"
import { IconAdjustmentsHorizontal } from "@tabler/icons-react"
import { SignedOutPrompt } from "@/components/signed-out-prompt"
import { StatFigures } from "@/components/market-table"
import { buyerHref, type TenderCollection } from "@/lib/tenders/directory"
import { getCollectionSummary } from "@/lib/tenders/market-query"
import type { CollectionSummary } from "@/lib/tenders/market"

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
  const summary =
    collection.kind === "industry"
      ? null
      : await getCollectionSummary(collection.province, collection.buyers)
  const searchHref = collection.province
    ? `/?region=${encodeURIComponent(collection.province)}`
    : collection.buyers?.length === 1
      ? `/?buyer=${encodeURIComponent(collection.buyers[0])}`
      : "/"
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: stringifyJsonLd(jsonLd) }}
      />
      <header className="border-b bg-canvas">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-6 md:px-6 md:py-10">
          <SeoBreadcrumbs
            items={[
              { name: "Discover", path: "/" },
              { name: "Browse tenders", path: "/tenders" },
              { name: collection.name, path },
            ]}
          />
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="flex max-w-2xl flex-col gap-3">
              <h1 className="text-display">{collection.title}</h1>
              <p className="text-body text-muted-foreground">{collection.description}</p>
            </div>
            <Button asChild variant="outline" className="w-fit bg-background">
              <Link href={searchHref}>
                <IconAdjustmentsHorizontal data-icon="inline-start" />
                Search and filter these
              </Link>
            </Button>
          </div>
          <CollectionFacts
            collection={collection}
            summary={summary}
            totalCount={listing.totalCount}
            buyerCount={listing.buyerCount}
          />
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 md:px-6 md:py-8">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-title">Open tenders</h2>
          <p className="text-sm text-muted-foreground">Closing soonest first</p>
        </div>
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
                documentsCount={tender.documents_count}
                isNew={tender.is_new}
                publishedAt={tender.published_at}
                analytics={{ activeFilterCount: 1, page, position: index + 1 }}
              />
            ))}
          </TenderResultList>
          ) : (
            <Empty>
              <EmptyHeader>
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
        <SignedOutPrompt
          surface={`collection_${collection.kind}`}
          title={`Keep ${collection.name} tenders you find in one place`}
          description="Save tenders to a free workspace and move each bid from reviewing to submitted, with its deadline and checklist alongside."
        />
        <section className="max-w-prose space-y-2 text-body">
          <h2 className="text-title">Before you respond</h2>
          <p>{collection.guidance}</p>
          <p className="text-muted-foreground">
            OpenBids is independent of the buyer. The official tender documents and amendments
            control the requirements.{" "}
            <Link className="underline underline-offset-4" href="/about">
              Read about our sources and coverage
            </Link>
            .
          </p>
          {collection.officialUrl ? (
            <p>
              <a
                href={collection.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-4"
              >
                Visit {collection.name}’s official website
              </a>
            </p>
          ) : null}
          <p>
            <Link className="underline underline-offset-4" href="/guides/tender-response-checklist">
              Use the tender response checklist
            </Link>
          </p>
        </section>
        <nav aria-label="Related collections" className="flex flex-wrap gap-2">
          {related.map((item) => (
            <Button asChild size="sm" variant="ghost" key={collectionPath(item)}>
              <Link href={collectionPath(item)}>{item.name} tenders</Link>
            </Button>
          ))}
        </nav>
      </main>
      <PublicFooter />
    </>
  )
}

const number = (value: number) => value.toLocaleString("en-ZA")

// The fact panel: counts the feed already supports, then the most common
// categories and (for provinces) the busiest buyers as links.
function CollectionFacts({
  collection,
  summary,
  totalCount,
  buyerCount,
}: {
  collection: TenderCollection
  summary: CollectionSummary | null
  totalCount: number
  buyerCount: number
}) {
  const figures = [
    { label: totalCount === 1 ? "Open tender" : "Open tenders", value: number(totalCount) },
    ...(summary
      ? [
          { label: "Closing in the next 7 days", value: number(summary.closingThisWeek) },
          { label: "Published in the last 7 days", value: number(summary.publishedThisWeek) },
        ]
      : []),
    ...(collection.kind !== "buyer" ? [{ label: "Buyers", value: number(buyerCount) }] : []),
    ...(collection.kind === "buyer" && summary?.medianResponseDays
      ? [{ label: "Typical days from publish to close", value: number(summary.medianResponseDays) }]
      : []),
  ]
  const region = collection.province ? `region=${encodeURIComponent(collection.province)}&` : ""
  const buyer =
    collection.buyers?.length === 1 ? `buyer=${encodeURIComponent(collection.buyers[0])}&` : ""
  return (
    <div className="flex flex-col gap-5">
      <StatFigures items={figures} />
      {summary && (summary.topCategories.length || (collection.kind === "province" && summary.topBuyers.length)) ? (
        <dl className="grid gap-4 border-t pt-4 text-sm sm:grid-cols-2">
          {summary.topCategories.length ? (
            <FactLinks
              label="Most common categories"
              items={summary.topCategories.map((item) => ({
                name: item.name,
                count: item.open,
                href: `/?${region}${buyer}industry=${item.value}`,
              }))}
            />
          ) : null}
          {collection.kind === "province" && summary.topBuyers.length ? (
            <FactLinks
              label="Busiest buyers"
              items={summary.topBuyers.map((item) => ({
                name: item.name,
                count: item.open,
                href: buyerHref(item.name),
              }))}
            />
          ) : null}
        </dl>
      ) : null}
    </div>
  )
}

function FactLinks({
  label,
  items,
}: {
  label: string
  items: { name: string; count: number; href: string }[]
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd>
        <ul className="flex flex-wrap gap-1.5">
          {items.map((item) => (
            <li key={item.href} className="min-w-0">
              <Link
                href={item.href}
                className="inline-flex max-w-full items-center gap-1.5 rounded-md border bg-background px-2 py-1 text-[0.8125rem] transition-colors hover:border-foreground/20 hover:bg-muted/60"
              >
                <span className="truncate">{item.name}</span>
                <span className="text-muted-foreground tabular-nums">{number(item.count)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </dd>
    </div>
  )
}
