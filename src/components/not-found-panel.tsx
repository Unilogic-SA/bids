import Link from "next/link";
import type { ReactNode } from "react";

import { PageHeader, PAGE_CONTAINER } from "@/components/page-header";
import { TenderSearchInput } from "@/components/tender-search-input";
import { cn } from "@/lib/utils";

const TOP_LINKS = [
  { href: "/", label: "Open tenders" },
  { href: "/tenders", label: "Browse by province, industry or buyer" },
  { href: "/guides", label: "Tender preparation guides" },
  { href: "/workspace", label: "Your workspace" },
];

// Shared 404 layout: a left-aligned message, a tender search and the main destinations.
export function NotFoundPanel({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <>
      <PageHeader eyebrow="404" title={title} description={description}>
        {action ? <div className="pt-2">{action}</div> : null}
      </PageHeader>
      <main className={cn(PAGE_CONTAINER, "flex flex-col gap-8 py-8 md:py-10")}>
        <form action="/" role="search" className="flex max-w-md flex-col gap-2">
          <label htmlFor="not-found-search" className="text-sm font-medium">
            Search open tenders
          </label>
          <TenderSearchInput id="not-found-search" />
        </form>
        <nav aria-label="Popular pages" className="flex flex-col gap-2">
          <h2 className="text-sm font-medium">Popular pages</h2>
          <ul className="flex max-w-3xl flex-col divide-y border-y text-sm">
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
    </>
  );
}
