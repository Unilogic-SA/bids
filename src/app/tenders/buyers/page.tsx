import Link from "next/link"
import { SeoBreadcrumbs } from "@/components/seo-breadcrumbs"
import { PublicFooter } from "@/components/public-footer"
import { BUYERS_INDEX_PATH, buyerLetter, buyerPath } from "@/lib/tenders/directory"
import { getBuyerDirectory } from "@/lib/tenders/buyer-query"
import { pageMetadata } from "@/lib/seo"

export const dynamic = "force-dynamic"

export const metadata = pageMetadata(
  "Government tender buyers A to Z",
  "Government departments, municipalities and state companies that publish tenders often, from A to Z.",
  BUYERS_INDEX_PATH
)

export default async function BuyersIndex() {
  const buyers = (await getBuyerDirectory()).filter((buyer) => buyer.indexable)
  const groups = new Map<string, typeof buyers>()
  for (const buyer of buyers) {
    const letter = buyerLetter(buyer.name)
    groups.set(letter, [...(groups.get(letter) ?? []), buyer])
  }
  const letters = [...groups.keys()]

  return (
    <>
      <header className="border-b">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-6 md:px-6 md:py-8">
          <SeoBreadcrumbs
            items={[
              { name: "Discover tenders", path: "/" },
              { name: "Browse tenders", path: "/tenders" },
              { name: "Buyers", path: BUYERS_INDEX_PATH },
            ]}
          />
          <div className="flex max-w-2xl flex-col gap-2">
            <h1 className="text-xl font-semibold tracking-tight md:text-2xl">
              Government tender buyers A to Z
            </h1>
            <p className="text-sm leading-6 text-muted-foreground">
              Departments, municipalities and state companies that publish tenders often. Pick one
              to see its open tenders.
            </p>
          </div>
          <nav aria-label="Jump to a letter">
            <ul className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
              {letters.map((letter) => (
                <li key={letter}>
                  <a
                    href={`#letter-${letter === "#" ? "0" : letter}`}
                    className="font-medium text-primary underline-offset-4 hover:underline dark:text-chart-1"
                  >
                    {letter}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl px-4 py-6 md:px-6 md:py-8">
        {/* One card for the whole directory; letters are rows divided by hairlines,
            not 26 separate cards. */}
        <div className="divide-y overflow-hidden rounded-xl bg-card ring-1 ring-border">
        {letters.map((letter) => (
          <section
            key={letter}
            id={`letter-${letter === "#" ? "0" : letter}`}
            aria-labelledby={`heading-${letter === "#" ? "0" : letter}`}
            className="grid scroll-mt-20 gap-2 p-4 sm:grid-cols-[3rem_minmax(0,1fr)] sm:gap-4"
          >
            <h2
              id={`heading-${letter === "#" ? "0" : letter}`}
              className="font-heading text-base font-medium"
            >
              {letter}
            </h2>
            <ul className="grid gap-x-6 text-sm sm:grid-cols-2 sm:gap-y-2 lg:grid-cols-3">
              {groups.get(letter)?.map((buyer) => (
                <li key={buyer.slug}>
                  <Link
                    href={buyerPath(buyer.slug)}
                    className="inline-flex min-h-8 items-center underline-offset-4 hover:text-primary hover:underline sm:min-h-0 dark:hover:text-chart-1"
                  >
                    {buyer.name}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
        </div>
      </main>
      <PublicFooter />
    </>
  )
}
