import Link from "next/link"

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import type { CatalogQualityCheck } from "@/lib/admin/quality"
import { cn } from "@/lib/utils"
import { ADMIN_CARD, AdminSection } from "./parts"

/** What's missing from tenders on the site, with a few to look at. */
export function CatalogQuality({ checks, sourceDescription }: { checks: CatalogQualityCheck[]; sourceDescription: string }) {
  return (
    <AdminSection title="Missing details">
      <div className={cn(ADMIN_CARD, "px-4")}>
        <Accordion type="single" collapsible>
          {checks.map((check) => (
            <AccordionItem key={check.id} value={check.id}>
              <AccordionTrigger className="items-center py-3 text-sm">
                <span className="flex min-w-0 flex-1 items-center justify-between gap-3 pr-2 text-left">
                  <span className="min-w-0">
                    {check.label}
                    <span className="block text-xs font-normal text-muted-foreground">{check.scope === "Full catalog" ? "All tenders" : check.scope}</span>
                  </span>
                  <span className={cn("shrink-0 tabular-nums", check.count ? "font-semibold" : "font-normal text-muted-foreground")}>{check.count === null ? "Unavailable" : check.count.toLocaleString("en-ZA")}</span>
                </span>
              </AccordionTrigger>
              <AccordionContent>
                {check.count === null ? (
                  <p className="text-muted-foreground">This check couldn&apos;t be loaded. Refresh the page.</p>
                ) : check.count === 0 ? (
                  <p className="text-muted-foreground">Nothing is missing.</p>
                ) : (
                  <div className="flex flex-col gap-2">
                    <p className="text-xs text-muted-foreground">
                      {check.count > check.examples.length ? `The newest ${check.examples.length}. ` : ""}The source may not have these details either.
                    </p>
                    <ul className="flex flex-col gap-2">
                      {check.examples.map((tender) => (
                        <li key={tender.ocid}>
                          <Link className="line-clamp-2 text-sm underline-offset-4 hover:underline" href={`/admin/tenders/${encodeURIComponent(tender.ocid)}`}>
                            {tender.title || tender.tender_no}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
      <p className="px-1 text-xs wrap-break-word text-muted-foreground">{sourceDescription}</p>
    </AdminSection>
  )
}
