import Link from "next/link"
import { IconPlus } from "@tabler/icons-react"
import { cn } from "@/lib/utils"

import { BrandLogo } from "@/components/brand-logo"
import {
  BUYERS_INDEX_PATH,
  FOOTER_BUYERS,
  PROVINCE_COLLECTIONS,
  buyerPath,
  collectionPath,
} from "@/lib/tenders/directory"
import { FOOTER_GUIDES, guidePath } from "@/lib/tenders/guides"
import { AnalyticsPreferencesLink } from "@/components/google-analytics"
import { copy } from "@/lib/content/copy"

const LINKS = [
  ["/tenders", "Browse tenders"],
  ["/services", "Services"],
  ["/guides", "Guides"],
  ["/about", "About"],
  ["/privacy", "Privacy policy"],
  ["/terms", "Terms"],
] as const

const DIRECTORY = [
  {
    id: "provinces",
    label: "Provinces",
    links: PROVINCE_COLLECTIONS.map((item) => [collectionPath(item), item.name] as const),
  },
  {
    id: "buyers",
    label: "Buyers",
    links: [
      ...FOOTER_BUYERS.map((buyer) => [buyerPath(buyer.slug), buyer.name] as const),
      [BUYERS_INDEX_PATH, "All buyers"] as const,
    ],
  },
  {
    id: "guides",
    label: "Guides",
    links: [
      ...FOOTER_GUIDES.map(([slug, label]) => [guidePath(slug), label] as const),
      ["/guides", "All guides"] as const,
    ],
  },
]

const linkClass = "text-sm text-muted-foreground transition-colors hover:text-foreground"
const SIGNED_IN_LINKS = [
  ["/about", "About"],
  ["/privacy", "Privacy policy"],
  ["/terms", "Terms"],
] as const

/** One group's links; under 640px each group folds behind a closed <details>. */
function DirectoryLinks({ id, links }: { id: string; links: readonly (readonly [string, string])[] }) {
  return (
    <ul aria-labelledby={id} className="flex flex-col sm:gap-1.5">
      {links.map(([href, label]) => (
        <li key={href}>
          {/* 32px rows on phones so short names like SITA are easy to tap. */}
          <Link href={href} className={cn(linkClass, "inline-flex min-h-8 items-center sm:min-h-0")}>
            {label}
          </Link>
        </li>
      ))}
    </ul>
  )
}

/**
 * Signed-in pages (the shell hint on <html>, set before first paint) get one
 * line: About, Privacy, Terms. Signed-out visitors get the tender directory,
 * which folds into three closed toggles on phones.
 */
export function PublicFooter() {
  return (
    <footer className="mt-auto w-full border-t bg-card">
      <div className="mx-auto hidden w-full max-w-7xl flex-wrap items-center gap-x-5 gap-y-2 px-4 py-4 md:px-6 [html[data-shell=app]_&]:flex">
        <nav aria-label="About OpenBids" className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {SIGNED_IN_LINKS.map(([href, label]) => (
            <Link key={href} href={href} className={linkClass}>
              {label}
            </Link>
          ))}
        </nav>
        <AnalyticsPreferencesLink className={linkClass} />
      </div>
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 md:px-6 [html[data-shell=app]_&]:hidden">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <BrandLogo />
          <nav aria-label="Public resources" className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {LINKS.map(([href, label]) => (
              <Link key={href} href={href} className={linkClass}>
                {label}
              </Link>
            ))}
            <AnalyticsPreferencesLink className={linkClass} />
          </nav>
        </div>
        <nav aria-label="Tender directory" className="hidden gap-6 sm:grid sm:grid-cols-3">
          {DIRECTORY.map((group) => (
            <div key={group.id} className="flex flex-col gap-2">
              <h2 id={`footer-${group.id}`} className="text-sm font-medium text-foreground">
                {group.label}
              </h2>
              <DirectoryLinks id={`footer-${group.id}`} links={group.links} />
            </div>
          ))}
        </nav>
        <nav aria-label="Tender directory" className="-my-2 divide-y sm:hidden">
          {DIRECTORY.map((group) => (
            <details key={group.id} className="group py-2">
              <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between text-sm font-medium text-foreground [&::-webkit-details-marker]:hidden">
                <span id={`footer-phone-${group.id}`}>{group.label}</span>
                <IconPlus aria-hidden="true" className="size-4 text-muted-foreground group-open:rotate-45" />
              </summary>
              <div className="pt-1 pb-2">
                <DirectoryLinks id={`footer-phone-${group.id}`} links={group.links} />
              </div>
            </details>
          ))}
        </nav>
        <p className="text-xs text-muted-foreground">{copy("footer.tagline")}</p>
      </div>
    </footer>
  )
}
