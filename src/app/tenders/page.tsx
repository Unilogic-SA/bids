import Link from "next/link"
import { IconBuildingCommunity, IconChevronRight, IconMap2, IconTools } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { Item, ItemActions, ItemContent, ItemTitle } from "@/components/ui/item"
import { SeoBreadcrumbs } from "@/components/seo-breadcrumbs"
import { PublicFooter } from "@/components/public-footer"
import { TenderCatalogStatsStrip } from "@/components/tender-catalog-stats"
import {
  INDUSTRY_COLLECTIONS,
  PROVINCE_COLLECTIONS,
  BUYER_COLLECTIONS,
  collectionPath,
} from "@/lib/tenders/directory"
import { getTenderCatalogStats } from "@/lib/tenders/query"
import { pageMetadata } from "@/lib/seo"

// The catalogue summary is a cached page refreshed hourly: one KV write an hour.
export const revalidate = 3600

export const metadata = pageMetadata(
  "Browse South African government tenders",
  "Find South African public tenders by province, industry or issuing buyer. Open notice details, closing dates and available official documents.",
  "/tenders"
)

const GROUPS = [
  { label: "By province", icon: IconMap2, items: PROVINCE_COLLECTIONS },
  { label: "By industry", icon: IconTools, items: INDUSTRY_COLLECTIONS },
  { label: "By buyer", icon: IconBuildingCommunity, items: BUYER_COLLECTIONS },
]

export default async function BrowseTenders() {
  const stats = await getTenderCatalogStats()
  return (
    <>
      <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-6 md:px-6 md:py-8">
        <div className="flex flex-col gap-4">
          <SeoBreadcrumbs
            items={[
              { name: "Discover", path: "/" },
              { name: "Browse tenders", path: "/tenders" },
            ]}
          />
          <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="flex max-w-2xl flex-col gap-2">
              <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Browse tenders</h1>
              <p className="text-sm leading-6 text-muted-foreground">
                Choose a province, industry or buyer to see its current public procurement notices.
                Use Discover for keyword search and more filters.
              </p>
            </div>
            <Button asChild variant="outline" className="w-fit">
              <Link href="/">Search all tenders</Link>
            </Button>
          </header>
        </div>
        {stats ? <TenderCatalogStatsStrip stats={stats} /> : null}
        {GROUPS.map((group) => (
          <section key={group.label} aria-labelledby={`browse-${group.label}`} className="flex flex-col gap-3">
            <h2
              id={`browse-${group.label}`}
              className="flex items-center gap-2 text-sm font-semibold"
            >
              <group.icon aria-hidden="true" className="size-4 text-muted-foreground" />
              {group.label}
            </h2>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {group.items.map((item) => (
                <li key={collectionPath(item)}>
                  <Item asChild variant="outline" className="hover:bg-muted/50">
                    <Link href={collectionPath(item)}>
                      <ItemContent>
                        <ItemTitle>{item.name}</ItemTitle>
                      </ItemContent>
                      <ItemActions>
                        <IconChevronRight aria-hidden="true" className="size-4 text-muted-foreground" />
                      </ItemActions>
                    </Link>
                  </Item>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </main>
      <PublicFooter />
    </>
  )
}
