import Link from "next/link"
import { notFound } from "next/navigation"
import { IconArrowRight, IconExternalLink } from "@tabler/icons-react"
import { SeoBreadcrumbs } from "@/components/seo-breadcrumbs"
import { PublicFooter } from "@/components/public-footer"
import { TenderListItem, TenderResultList } from "@/components/tender-list-item"
import { renderTime } from "@/lib/render-time"
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import { BUYERS_INDEX_PATH, buyerPath, type BuyerEntry } from "@/lib/tenders/directory"
import { findBuyer, getBuyerListing, getBuyerRecentlyClosed } from "@/lib/tenders/buyer-query"
import { buildTenderPath } from "@/lib/tenders/format"
import { absoluteUrl, pageMetadata, stringifyJsonLd } from "@/lib/seo"

export type BuyerPageProps = {
  params: Promise<{ slug: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function readPage(raw: string | string[] | undefined) {
  if (raw === undefined) return 1
  if (typeof raw !== "string" || !/^[1-9]\d{0,3}$/.test(raw) || Number(raw) > 4000) notFound()
  return Number(raw)
}

function pageHref(buyer: Pick<BuyerEntry, "slug">, page: number) {
  return `${buyerPath(buyer.slug)}${page > 1 ? `?page=${page}` : ""}`
}

async function load(props: BuyerPageProps) {
  const { slug } = await props.params
  const buyer = await findBuyer(slug)
  if (!buyer) notFound()
  const page = readPage((await props.searchParams).page)
  const listing = await getBuyerListing(slug, page)
  if (page > 1 && page > listing.pageCount) notFound()
  return { buyer, page, listing }
}

export async function buyerMetadata(props: BuyerPageProps) {
  const { buyer, page, listing } = await load(props)
  return pageMetadata(
    `${buyer.name} tenders${page > 1 ? ` – Page ${page}` : ""}`,
    listing.totalCount
      ? `Open tenders from ${buyer.name}, with closing dates and tender documents, from the National Treasury eTenders feed.`
      : `${buyer.name} has no open tenders right now. See its recently closed tenders, from the National Treasury eTenders feed.`,
    pageHref(buyer, page),
    buyer.indexable
  )
}

/** One sentence with the only number on the page. */
function summary(buyer: BuyerEntry, total: number) {
  if (total === 0) return `${buyer.name} has no open tenders right now.`
  return `${buyer.name} has ${total.toLocaleString("en-ZA")} open ${
    total === 1 ? "tender" : "tenders"
  }, closing soonest first.`
}

export async function BuyerPage(props: BuyerPageProps) {
  const { buyer, page, listing } = await load(props)
  const recentlyClosed = page === 1 ? await getBuyerRecentlyClosed(buyer.slug) : []
  const title = `${buyer.name} tenders`
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": absoluteUrl(pageHref(buyer, page)),
    name: title,
    url: absoluteUrl(pageHref(buyer, page)),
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
  const linkClass =
    "inline-flex items-center gap-1.5 font-medium text-primary underline-offset-4 hover:underline dark:text-chart-1"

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
              { name: "Discover tenders", path: "/" },
              { name: "Browse tenders", path: "/tenders" },
              { name: "Buyers", path: BUYERS_INDEX_PATH },
              { name: buyer.name, path: buyerPath(buyer.slug) },
            ]}
          />
          <div className="flex max-w-2xl flex-col gap-2">
            <h1 className="text-xl font-semibold tracking-tight md:text-2xl">{title}</h1>
            <p className="text-sm leading-6 text-muted-foreground">
              {summary(buyer, listing.totalCount)}
            </p>
          </div>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-6 md:px-6 md:py-8">
        {listing.items.length ? (
          <TenderResultList label={`Open ${buyer.name} tenders`}>
            {listing.items.map((tender, index) => (
              <TenderListItem
                renderedAt={renderTime()}
                key={tender.ocid}
                ocid={tender.ocid}
                detailUrl={tender.detail_path || buildTenderPath(tender.ocid)}
                title={tender.bid_description || tender.title_snippet || tender.title}
                buyer={tender.buyer_name || tender.department}
                province={tender.province}
                industry={tender.industry}
                tenderNumber={tender.tender_no}
                closingDate={tender.closing_at}
                documentsCount={tender.documents_count}
                analytics={{ activeFilterCount: 1, page, position: index + 1 }}
              />
            ))}
          </TenderResultList>
        ) : null}
        {listing.pageCount > 1 ? (
          <Pagination>
            <PaginationContent>
              {page > 1 ? (
                <PaginationItem>
                  <PaginationPrevious href={pageHref(buyer, page - 1)} />
                </PaginationItem>
              ) : null}
              {Array.from(
                { length: Math.min(5, listing.pageCount) },
                (_, index) => Math.max(1, Math.min(page - 2, listing.pageCount - 4)) + index
              ).map((number) => (
                <PaginationItem key={number}>
                  <PaginationLink href={pageHref(buyer, number)} isActive={number === page}>
                    {number}
                  </PaginationLink>
                </PaginationItem>
              ))}
              {page < listing.pageCount ? (
                <PaginationItem>
                  <PaginationNext href={pageHref(buyer, page + 1)} />
                </PaginationItem>
              ) : null}
            </PaginationContent>
          </Pagination>
        ) : null}
        {recentlyClosed.length ? (
          <section aria-labelledby="recently-closed" className="flex flex-col gap-3">
            <h2 id="recently-closed" className="font-heading text-base font-medium">
              Recently closed
            </h2>
            <TenderResultList>
              {recentlyClosed.map((tender) => (
                <TenderListItem
                  renderedAt={renderTime()}
                  headingLevel="h3"
                  key={tender.ocid}
                  ocid={tender.ocid}
                  detailUrl={tender.detail_path || buildTenderPath(tender.ocid)}
                  title={tender.bid_description || tender.title_snippet || tender.title}
                  buyer={tender.buyer_name || tender.department}
                  province={tender.province}
                  tenderNumber={tender.tender_no}
                  closingDate={tender.closing_at}
                />
              ))}
            </TenderResultList>
          </section>
        ) : null}
        <ul className="flex flex-col gap-1.5 text-sm">
          {buyer.officialUrl ? (
            <li>
              <a href={buyer.officialUrl} target="_blank" rel="noopener noreferrer" className={linkClass}>
                {buyer.name} website
                <IconExternalLink aria-hidden="true" className="size-3.5" />
              </a>
            </li>
          ) : null}
          <li>
            <Link href={BUYERS_INDEX_PATH} className={linkClass}>
              All buyers
              <IconArrowRight aria-hidden="true" className="size-3.5" />
            </Link>
          </li>
        </ul>
      </main>
      <PublicFooter />
    </>
  )
}
