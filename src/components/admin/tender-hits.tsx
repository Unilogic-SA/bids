import Link from "next/link"

import type { TenderHit } from "@/lib/admin/tenders"
import { cn } from "@/lib/utils"
import { ADMIN_LIST, ADMIN_ROW } from "./parts"

const dayFormat = new Intl.DateTimeFormat("en-ZA", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Johannesburg" })

export function TenderHits({ hits }: { hits: TenderHit[] }) {
  return (
    <ul className={ADMIN_LIST}>
      {hits.map((hit) => (
        <li key={hit.ocid}>
          <Link href={`/admin/tenders/${encodeURIComponent(hit.ocid)}`} className={cn(ADMIN_ROW, "grid gap-0.5 px-4 py-3")}>
            <span className="line-clamp-2 text-sm font-medium">{hit.title || hit.tender_no}</span>
            <span className="truncate text-xs text-muted-foreground">
              {[hit.tender_no, hit.buyer_name, hit.closing_at ? `Closes ${dayFormat.format(new Date(hit.closing_at))}` : null, hit.derived_status.replaceAll("_", " ")].filter(Boolean).join(" · ")}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
