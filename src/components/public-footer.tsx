import Link from "next/link"

import { BrandLogo } from "@/components/brand-logo"
import { Separator } from "@/components/ui/separator"

const LINKS = [
  ["/tenders", "Browse tenders"],
  ["/guides", "Guides"],
  ["/about", "About & sources"],
  ["/privacy", "Privacy"],
  ["/terms", "Terms"],
] as const

export function PublicFooter() {
  return (
    <footer className="mt-auto w-full border-t">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-8 md:px-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <BrandLogo />
          <nav aria-label="Public resources" className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {LINKS.map(([href, label]) => (
              <Link
                key={href}
                href={href}
                className="text-xs text-muted-foreground transition-colors hover:text-foreground"
              >
                {label}
              </Link>
            ))}
          </nav>
        </div>
        <Separator />
        <p className="text-xs text-muted-foreground">
          Independent public tender discovery. Not affiliated with National Treasury or the issuing
          buyers.
        </p>
      </div>
    </footer>
  )
}
