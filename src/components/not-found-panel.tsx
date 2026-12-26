import Link from "next/link";
import type { ReactNode } from "react";

import { IconChevronRight } from "@tabler/icons-react";

import { PageHeader, PAGE_CONTAINER, PAGE_MAIN } from "@/components/page-header";
import { PublicFooter } from "@/components/public-footer";
import { TenderSearchInput } from "@/components/tender-search-input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const TOP_LINKS = [
  { href: "/", label: "Discover tenders" },
  { href: "/tenders", label: "Browse tenders" },
  { href: "/guides", label: "Tender preparation guides" },
  { href: "/workspace", label: "Your workspace" },
];

// Shared 404 layout: a left-aligned message with one blue next step, a tender search and secondary links.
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
        <div className="pt-2">
          {action ?? (
            <Button asChild size="sm">
              <Link href="/">Discover tenders</Link>
            </Button>
          )}
        </div>
      </PageHeader>
      <main className={cn(PAGE_CONTAINER, PAGE_MAIN, "flex flex-col gap-8")}>
        <form action="/" role="search" className="flex max-w-md flex-col gap-2">
          <label htmlFor="not-found-search" className="text-sm font-medium">
            Search open tenders
          </label>
          <TenderSearchInput id="not-found-search" />
        </form>
        <nav aria-label="Popular pages" className="flex flex-col gap-2">
          <h2 className="section-heading">Popular pages</h2>
          {/* Same width as the search above, as rows in one card with a chevron, so they read as destinations. */}
          <ul className="flex max-w-md flex-col divide-y overflow-hidden rounded-xl bg-card text-sm ring-1 ring-border">
            {TOP_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="group flex min-h-11 items-center justify-between gap-3 px-4 py-2.5 outline-none transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
                >
                  <span className="underline-offset-4 group-hover:underline">{link.label}</span>
                  <IconChevronRight aria-hidden className="size-4 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </main>
      <PublicFooter />
    </>
  );
}
