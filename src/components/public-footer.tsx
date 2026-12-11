import Link from "next/link"

import { BrandLogo } from "@/components/brand-logo"
import {
  BUYERS_INDEX_PATH,
  FOOTER_BUYERS,
  PROVINCE_COLLECTIONS,
  buyerPath,
  collectionPath,
} from "@/lib/tenders/directory"
import { FOOTER_GUIDES, guidePath } from "@/lib/tenders/guides"

const LINKS = [
  ["/tenders", "Browse tenders"],
  ["/services", "Services"],
  ["/guides", "Guides"],
  ["/about", "About & sources"],
  ["/privacy", "Privacy"],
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

const linkClass = "text-xs text-muted-foreground transition-colors hover:text-foreground"

export function PublicFooter() {
  return (
    <footer className="mt-auto w-full border-t">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 md:px-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <BrandLogo animated />
          <nav aria-label="Public resources" className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {LINKS.map(([href, label]) => (
              <Link key={href} href={href} className={linkClass}>
                {label}
              </Link>
            ))}
          </nav>
        </div>
        <nav aria-label="Tender directory" className="grid gap-6 sm:grid-cols-3">
          {DIRECTORY.map((group) => (
            <div key={group.id} className="flex flex-col gap-2">
              <h2 id={`footer-${group.id}`} className="text-xs font-medium text-foreground">
                {group.label}
              </h2>
              <ul aria-labelledby={`footer-${group.id}`} className="flex flex-col gap-1.5">
                {group.links.map(([href, label]) => (
                  <li key={href}>
                    <Link href={href} className={linkClass}>
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <p className="text-xs text-muted-foreground">
          Independent public tender discovery. Not affiliated with National Treasury or the issuing
          buyers.
        </p>
      </div>
    </footer>
  )
}
