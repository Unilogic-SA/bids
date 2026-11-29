import Link from "next/link"
import { IconSearch } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { SeoBreadcrumbs } from "@/components/seo-breadcrumbs"
import { PublicFooter } from "@/components/public-footer"
import { MarketTable, StatFigures, type MarketTableRow } from "@/components/market-table"
import { SignedOutPrompt } from "@/components/signed-out-prompt"
import {
  INDUSTRY_COLLECTIONS,
  PROVINCE_COLLECTIONS,
  BUYER_COLLECTIONS,
  buyerHref,
  collectionPath,
} from "@/lib/tenders/directory"
import { getMarketSummary } from "@/lib/tenders/market-query"
import type { MarketSummary } from "@/lib/tenders/market"
import { pageMetadata } from "@/lib/seo"

// Rendered per request and kept in the shared edge cache (src/lib/edge-cache.ts),
// like Discover and the directory pages.
export const dynamic = "force-dynamic"

export const metadata = pageMetadata(
  "Browse South African government tenders",
  "Find South African public tenders by province, industry or issuing buyer. Open notice details, closing dates and available official documents.",
  "/tenders"
)

const TOP_BUYERS = 15
const number = (value: number) => value.toLocaleString("en-ZA")

export default async function BrowseTenders() {
  const market = await getMarketSummary()

  return (
    <>
      <header className="border-b bg-canvas">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-6 md:px-6 md:py-10">
          <SeoBreadcrumbs
            items={[
              { name: "Discover", path: "/" },
              { name: "Browse tenders", path: "/tenders" },
            ]}
          />
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="flex max-w-2xl flex-col gap-3">
              <h1 className="text-display">Browse tenders</h1>
              <p className="text-body text-muted-foreground">
                Where South Africa’s open public tenders are, by province, category and buyer. Open a
                row to see its current notices.
              </p>
            </div>
            <Button asChild variant="outline" className="w-fit bg-background">
              <Link href="/">
                <IconSearch data-icon="inline-start" />
                Search all tenders
              </Link>
            </Button>
          </div>
          {market ? (
            <StatFigures
              items={[
                { label: "Open tenders", value: number(market.total) },
                { label: "Closing in the next 7 days", value: number(market.closingThisWeek) },
                { label: "Buyers with open tenders", value: number(market.buyerCount) },
              ]}
            />
          ) : null}
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-8 md:px-6 md:py-10">
        {market ? <MarketSections market={market} /> : <FallbackLinks />}
        <SignedOutPrompt
          surface="browse"
          title="Keep the tenders you find in one place"
          description="Save tenders to a free workspace and move each bid from reviewing to submitted, with its deadline and checklist alongside."
        />
        <section aria-labelledby="browse-collections" className="flex flex-col gap-3">
          <h2 id="browse-collections" className="text-title">
            Collections
          </h2>
          <p className="text-sm text-muted-foreground">
            Curated pages with guidance for responding, by topic and by buyer.
          </p>
          <ul className="flex flex-wrap gap-2">
            {[...INDUSTRY_COLLECTIONS, ...BUYER_COLLECTIONS].map((item) => (
              <li key={collectionPath(item)}>
                <Button asChild size="sm" variant="outline">
                  <Link href={collectionPath(item)}>{item.name}</Link>
                </Button>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <PublicFooter />
    </>
  )
}

function MarketSections({ market }: { market: MarketSummary }) {
  const provinceRows: MarketTableRow[] = market.provinces.map((item) => {
    const collection = PROVINCE_COLLECTIONS.find((province) => province.province === item.name)
    return {
      ...item,
      href: collection ? collectionPath(collection) : `/?region=${encodeURIComponent(item.name)}`,
    }
  })
  const categoryRows: MarketTableRow[] = market.categories.map((item) => ({
    ...item,
    href: `/?industry=${item.value}`,
  }))
  const topBuyers = market.buyers.slice(0, TOP_BUYERS)
  const curatedMissing = BUYER_COLLECTIONS.flatMap((collection) => collection.buyers ?? [])
    .filter((name) => !topBuyers.some((buyer) => buyer.name === name))
    .map((name) => market.buyers.find((buyer) => buyer.name === name))
    .filter((buyer) => buyer !== undefined)
  const buyerRows: MarketTableRow[] = [...topBuyers, ...curatedMissing].map((item) => ({
    ...item,
    href: buyerHref(item.name),
  }))

  return (
    <>
      <MarketSection id="browse-provinces" title="By province">
        <MarketTable caption="Open tenders by province" nameLabel="Province" rows={provinceRows} />
      </MarketSection>
      <MarketSection id="browse-categories" title="By category">
        <MarketTable caption="Open tenders by category" nameLabel="Category" rows={categoryRows} />
      </MarketSection>
      <MarketSection
        id="browse-buyers"
        title="Buyers with the most open tenders"
        description={`The ${number(topBuyers.length)} busiest of ${number(market.buyerCount)} buyers. Search Discover by buyer for the rest.`}
      >
        <MarketTable caption="Open tenders by buyer" nameLabel="Buyer" rows={buyerRows} />
      </MarketSection>
    </>
  )
}

function MarketSection({
  id,
  title,
  description,
  children,
}: {
  id: string
  title: string
  description?: string
  children: React.ReactNode
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id={id} className="text-title">
          {title}
        </h2>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {children}
    </section>
  )
}

// Without catalogue counts the page still links every province.
function FallbackLinks() {
  return (
    <section aria-labelledby="browse-provinces" className="flex flex-col gap-3">
      <h2 id="browse-provinces" className="text-title">
        By province
      </h2>
      <p className="text-sm text-muted-foreground">Open tender counts are unavailable right now.</p>
      <ul className="flex flex-wrap gap-2">
        {PROVINCE_COLLECTIONS.map((item) => (
          <li key={collectionPath(item)}>
            <Button asChild size="sm" variant="outline">
              <Link href={collectionPath(item)}>{item.name}</Link>
            </Button>
          </li>
        ))}
      </ul>
    </section>
  )
}
