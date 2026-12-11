import Link from "next/link"
import { IconArrowRight, IconBuildingCommunity, IconMap2, IconTools } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { Item, ItemActions, ItemContent, ItemMedia, ItemTitle } from "@/components/ui/item"
import { SeoBreadcrumbs } from "@/components/seo-breadcrumbs"
import { PublicFooter } from "@/components/public-footer"
import { CollectionMark } from "@/components/tender-collection-mark"
import {
  INDUSTRY_COLLECTIONS,
  PROVINCE_COLLECTIONS,
  FEATURED_BUYERS,
  BUYERS_INDEX_PATH,
  collectionPath,
} from "@/lib/tenders/directory"
import { pageMetadata } from "@/lib/seo"
import { cn } from "@/lib/utils"

export const metadata = pageMetadata(
  "Browse South African government tenders",
  "Find South African public tenders by province, industry or issuing buyer. Open notice details, closing dates and available official documents.",
  "/tenders"
)

const GROUPS = [
  { id: "province", label: "By province", icon: IconMap2, items: PROVINCE_COLLECTIONS, compact: true },
  { id: "industry", label: "By industry", icon: IconTools, items: INDUSTRY_COLLECTIONS },
  { id: "buyer", label: "By buyer", icon: IconBuildingCommunity, items: FEATURED_BUYERS },
]

export default function BrowseTenders() {
  return (
    <>
      <header className="border-b">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-6 md:px-6 md:py-8">
          <SeoBreadcrumbs
            items={[
              { name: "Discover", path: "/" },
              { name: "Browse tenders", path: "/tenders" },
            ]}
          />
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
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
          </div>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-6 md:px-6 md:py-8">
        {GROUPS.map((group) => (
          <section
            key={group.id}
            aria-labelledby={`browse-${group.id}`}
            className="flex flex-col gap-3"
          >
            <div className="flex items-center gap-2.5">
              <span className="flex size-6 items-center justify-center rounded-md bg-primary/10 text-primary dark:bg-primary/30 dark:text-chart-1">
                <group.icon aria-hidden="true" className="size-3.5" />
              </span>
              <h2 id={`browse-${group.id}`} className="text-sm font-semibold">
                {group.label}
              </h2>
            </div>
            <ul className={cn("grid gap-2 sm:grid-cols-2 lg:grid-cols-3", group.compact && "grid-cols-2")}>
              {group.items.map((item) => (
                <li key={collectionPath(item)}>
                  <Item
                    asChild
                    variant="outline"
                    className="group bg-card hover:border-primary/30 [a]:hover:bg-primary/[0.03] dark:hover:border-chart-1/30 dark:[a]:hover:bg-primary/10"
                  >
                    <Link href={collectionPath(item)}>
                      <ItemMedia>
                        <CollectionMark
                          collection={item}
                          className="group-hover:bg-primary group-hover:text-primary-foreground dark:group-hover:text-primary-foreground"
                        />
                      </ItemMedia>
                      <ItemContent>
                        <ItemTitle className="text-sm">{item.name}</ItemTitle>
                      </ItemContent>
                      <ItemActions className={cn(group.compact && "max-sm:hidden")}>
                        <IconArrowRight
                          aria-hidden="true"
                          className="size-4 text-muted-foreground transition-[color,transform] group-hover:translate-x-0.5 group-hover:text-primary motion-reduce:transition-none dark:group-hover:text-chart-1"
                        />
                      </ItemActions>
                    </Link>
                  </Item>
                </li>
              ))}
            </ul>
            {group.id === "buyer" ? (
              <p className="text-sm">
                <Link
                  href={BUYERS_INDEX_PATH}
                  className="inline-flex items-center gap-1.5 font-medium text-primary underline-offset-4 hover:underline dark:text-chart-1"
                >
                  All buyers A to Z
                  <IconArrowRight aria-hidden="true" className="size-3.5" />
                </Link>
              </p>
            ) : null}
          </section>
        ))}
      </main>
      <PublicFooter />
    </>
  )
}
