import Link from "next/link"
import type { ReactNode } from "react"

import { TenderSearchInput } from "@/components/tender-search-input"

const TOP_LINKS = [
  { href: "/", label: "Open tenders" },
  { href: "/tenders", label: "Browse by province, industry or buyer" },
  { href: "/guides", label: "Tender preparation guides" },
  { href: "/workspace", label: "Your workspace" },
]

// Shared 404 layout: a left-aligned message, a tender search and the main destinations.
export function NotFoundPanel({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-12 md:px-6 md:py-20">
      <div className="flex flex-col gap-2">
        <p className="text-xs font-medium text-muted-foreground">404</p>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="max-w-xl text-sm leading-6 text-muted-foreground">{description}</p>
        {action ? <div className="pt-2">{action}</div> : null}
      </div>
      <form action="/" role="search" className="flex max-w-md flex-col gap-2">
        <label htmlFor="not-found-search" className="text-sm font-medium">
          Search open tenders
        </label>
        <TenderSearchInput id="not-found-search" />
      </form>
      <nav aria-label="Popular pages" className="flex flex-col gap-2">
        <h2 className="text-sm font-medium">Popular pages</h2>
        <ul className="flex flex-col divide-y border-y text-sm">
          {TOP_LINKS.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className="-mx-2 block rounded-md px-2 py-2.5 underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/30"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </main>
  )
}
