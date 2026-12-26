import { buyerDisplayName } from "@/lib/tenders/presentation"
import Link from "next/link"

import { describeAnswers } from "@/lib/services/questions"
import type { ServiceSpace } from "@/lib/services/thread"
import { cn } from "@/lib/utils"
import { dateOf } from "./format"

/** What was asked for, in the request's own words. */
export function RequestAnswers({ request, tenderHref, className }: { request: ServiceSpace; tenderHref?: (ocid: string) => string; className?: string }) {
  const { tender } = request
  const rows = describeAnswers(request.slug, request.details)
  return (
    <dl className={cn("flex flex-col gap-3 text-sm [&_dd]:wrap-break-word [&_dt]:text-xs [&_dt]:text-muted-foreground", className)}>
      {tender ? (
        <div className="flex flex-col gap-0.5">
          <dt>Tender</dt>
          <dd className="flex flex-col gap-0.5">
            <Link href={(tenderHref ?? defaultTenderHref)(tender.ocid)} className="line-clamp-4 font-medium underline-offset-4 hover:underline">
              {tender.title || tender.reference || "Open the tender"}
            </Link>
            <span className="text-xs text-muted-foreground">
              {[tender.reference, buyerDisplayName(tender.buyer), tender.closingAt ? `Closes ${dateOf(tender.closingAt)}` : null].filter(Boolean).join(" · ")}
            </span>
          </dd>
        </div>
      ) : null}
      {rows.map((row) => (
        <div key={row.label} className="flex flex-col gap-0.5">
          <dt>{row.label}</dt>
          <dd>{row.values.length === 1 ? row.values[0] : <ul className="flex list-disc flex-col gap-0.5 pl-4">{row.values.map((value) => <li key={value}>{value}</li>)}</ul>}</dd>
        </div>
      ))}
      {request.companyName ? (
        <div className="flex flex-col gap-0.5">
          <dt>Business name</dt>
          <dd>{request.companyName}</dd>
        </div>
      ) : null}
      {request.note ? (
        <div className="flex flex-col gap-0.5">
          <dt>Notes</dt>
          <dd className="whitespace-pre-wrap">{request.note}</dd>
        </div>
      ) : null}
    </dl>
  )
}

const defaultTenderHref = (ocid: string) => `/tenders/${encodeURIComponent(ocid)}`
