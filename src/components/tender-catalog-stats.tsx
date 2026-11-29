import Link from "next/link"

import type { TenderCatalogStats } from "@/lib/tenders/query"

const format = (value: number) => value.toLocaleString("en-ZA")

/**
 * Lead-metric strip: one large figure for open tenders and three supporting
 * counts. Neutral colour throughout; the figures carry the hierarchy.
 */
export function TenderCatalogStatsStrip({ stats }: { stats: TenderCatalogStats }) {
  const supporting = [
    { label: "Closing in the next 24 hours", value: stats.closingWithinDay },
    { label: "Closing in the next 7 days", value: stats.closingWithinWeek },
    { label: "Published in the last 7 days", value: stats.publishedThisWeek },
  ]

  return (
    <section
      aria-labelledby="catalog-stats-heading"
      className="grid rounded-lg border md:grid-cols-[minmax(0,1.2fr)_minmax(0,3fr)]"
    >
      <h2 id="catalog-stats-heading" className="sr-only">
        Open tenders at a glance
      </h2>
      <div className="flex flex-col gap-1 p-4 md:p-5">
        <dl className="flex flex-col gap-1">
          <dt className="text-xs text-muted-foreground">Open tenders</dt>
          <dd className="text-4xl font-semibold tracking-tight tabular-nums">
            {format(stats.open)}
          </dd>
        </dl>
        <Link
          href="/"
          className="w-fit text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          Search all open tenders
        </Link>
      </div>
      <dl className="grid grid-cols-3 divide-x border-t md:border-t-0 md:border-l">
        {supporting.map((item) => (
          <div key={item.label} className="flex flex-col justify-end gap-1 p-4 md:p-5">
            <dt className="text-xs leading-4 text-muted-foreground">{item.label}</dt>
            <dd className="text-xl font-semibold tracking-tight tabular-nums">
              {format(item.value)}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
