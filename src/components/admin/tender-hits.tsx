import Link from "next/link";

import type { TenderHit } from "@/lib/admin/tenders";
import { tenderName } from "@/lib/admin/tenders-rules";
import { statusLabel } from "@/lib/tenders/format";
import { cn } from "@/lib/utils";
import { ADMIN_LIST, ADMIN_ROW } from "./parts";

const dayFormat = new Intl.DateTimeFormat("en-ZA", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Africa/Johannesburg",
});

export function TenderHits({ hits }: { hits: TenderHit[] }) {
  return (
    <ul className={ADMIN_LIST}>
      {hits.map((hit) => (
        <li key={hit.ocid}>
          <Link
            href={`/admin/tenders/${encodeURIComponent(hit.ocid)}`}
            className={cn(ADMIN_ROW, "grid gap-0.5 px-4 py-3")}
          >
            <span className="line-clamp-2 text-sm font-medium">
              {tenderName(hit)}
            </span>
            <span className="truncate text-xs text-muted-foreground">
              {[
                hit.admin_hidden_at ? "Hidden" : null,
                hit.tender_no,
                hit.buyer_name,
                hit.closing_at
                  ? `Closes ${dayFormat.format(new Date(hit.closing_at))}`
                  : null,
                statusLabel(hit.derived_status),
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
