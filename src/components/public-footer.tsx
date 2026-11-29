import Link from "next/link"

import { BrandLogo } from "@/components/brand-logo"
import { Separator } from "@/components/ui/separator"
import {
  BUYER_COLLECTIONS,
  INDUSTRY_COLLECTIONS,
  PROVINCE_COLLECTIONS,
  collectionPath,
} from "@/lib/tenders/directory"
import { GUIDES, guidePath } from "@/lib/tenders/guides"

type FooterLink = { href: string; label: string }
type FooterGroup = { title: string; links: FooterLink[] }

const toLinks = (items: { kind: "province" | "industry" | "buyer"; slug: string; name: string }[]) =>
  items.map((item) => ({ href: collectionPath(item), label: item.name }))

const COLUMNS: FooterGroup[][] = [
  [{ title: "Provinces", links: toLinks(PROVINCE_COLLECTIONS) }],
  [
    { title: "Industries", links: toLinks(INDUSTRY_COLLECTIONS) },
    { title: "Buyers", links: toLinks(BUYER_COLLECTIONS) },
  ],
  [
    {
      title: "Guides",
      links: [
        ...GUIDES.map((guide) => ({ href: guidePath(guide.slug), label: guide.title })),
        { href: "/guides", label: "All guides" },
      ],
    },
  ],
  [
    {
      title: "OpenBids",
      links: [
        { href: "/", label: "Discover" },
        { href: "/tenders", label: "Browse tenders" },
        { href: "/about", label: "About & sources" },
        { href: "/privacy", label: "Privacy" },
        { href: "/terms", label: "Terms" },
      ],
    },
  ],
]

export function PublicFooter() {
  return (
    <footer className="mt-auto w-full border-t">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-10 md:px-6">
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-4 lg:grid-cols-[minmax(0,1.4fr)_repeat(4,minmax(0,1fr))] lg:gap-x-8">
          <div className="col-span-2 flex flex-col gap-3 md:col-span-4 lg:col-span-1">
            <BrandLogo />
            <p className="max-w-xs text-xs leading-5 text-muted-foreground">
              South African public tenders from the National Treasury eTenders feed, with
              documents, deadlines and a workspace to track your bids.
            </p>
          </div>
          {COLUMNS.map((groups) => (
            <div key={groups[0].title} className="flex flex-col gap-6">
              {groups.map((group) => (
                <nav key={group.title} aria-label={`Footer: ${group.title}`} className="flex flex-col gap-3">
                  <h2 className="text-xs font-medium">{group.title}</h2>
                  <ul className="flex flex-col gap-2">
                    {group.links.map((link) => (
                      <li key={link.href}>
                        <Link
                          href={link.href}
                          className="text-xs leading-5 text-muted-foreground transition-colors hover:text-foreground"
                        >
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>
              ))}
            </div>
          ))}
        </div>
        <Separator />
        <div className="flex flex-col gap-2 text-xs text-muted-foreground md:flex-row md:items-center md:justify-between">
          <p>
            Independent public tender discovery. Not affiliated with National Treasury or the
            issuing buyers.
          </p>
          <p>Operated by Unilogic (Pty) Ltd</p>
        </div>
      </div>
    </footer>
  )
}
