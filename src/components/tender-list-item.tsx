"use client"

import Link from "next/link"
import type { ReactNode } from "react"
import {
  IconBuildingCommunity,
  IconCategory,
  IconFileText,
  IconMapPin,
} from "@tabler/icons-react"

import { Badge } from "@/components/ui/badge"
import { TenderStatusTag } from "@/components/tender-status-tag"
import { trackUmamiEvent } from "@/lib/analytics"
import { parseTenderTimestamp } from "@/lib/tenders/calendar"
import { buyerHref } from "@/lib/tenders/directory"
import { formatTenderStatusTag, normalizeTenderTitle } from "@/lib/tenders/presentation"
import { SAST_TIME_ZONE } from "@/lib/sast-date"
import { cn } from "@/lib/utils"

const NEW_BADGE_WINDOW_MS = 48 * 60 * 60 * 1_000

const closingDayFormatter = new Intl.DateTimeFormat("en-ZA", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: SAST_TIME_ZONE,
})

const closingTimeFormatter = new Intl.DateTimeFormat("en-ZA", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: SAST_TIME_ZONE,
})

const publishedFormatter = new Intl.DateTimeFormat("en-ZA", {
  day: "numeric",
  month: "short",
  timeZone: SAST_TIME_ZONE,
})

// A bordered, divided list. Rows share one surface so a page of results reads
// as a single table rather than a stack of separate cards.
export function TenderResultList({
  children,
  className,
  label,
}: {
  children: ReactNode
  className?: string
  label?: string
}) {
  return (
    <section
      aria-label={label}
      className={cn("flex flex-col divide-y overflow-hidden rounded-lg border bg-card", className)}
    >
      {children}
    </section>
  )
}

type TenderListItemProps = {
  headingLevel?: "h2" | "h3"
  title?: string | null
  buyer?: string | null
  /** The feed's buyer name, when `buyer` shows it; only then is the buyer linked. */
  buyerName?: string | null
  province?: string | null
  industry?: string | null
  procurementType?: string | null
  documentsCount?: number | null
  tenderNumber?: string | null
  closingDate?: string | null
  isNew?: boolean | null
  publishedAt?: string | null
  detailUrl: string
  resultId?: string
  analytics?: {
    activeFilterCount: number
    page: number
    position: number
  }
}

// Row anatomy: status-and-time tag, title (the link), one meta line with a
// linked buyer, and the closing date and time in a fixed right column.
export function TenderListItem({
  headingLevel = "h2",
  title,
  buyer,
  buyerName,
  province,
  industry,
  procurementType,
  documentsCount,
  tenderNumber,
  closingDate,
  isNew,
  publishedAt,
  detailUrl,
  resultId,
  analytics,
}: TenderListItemProps) {
  const Heading = headingLevel
  const displayTitle = normalizeTenderTitle(cleanText(title)) || "Tender title not supplied"
  const displayBuyer = cleanText(buyer)
  const linkedBuyer = cleanText(buyerName)
  const displayProvince = cleanText(province)
  const displayIndustry = cleanText(industry)
  const displayTenderNumber = cleanText(tenderNumber)
  const status = formatTenderStatusTag(closingDate)
  const closingAt = parseTenderTimestamp(closingDate)
  const published = parseTenderTimestamp(publishedAt)
  const showNewBadge = Boolean(isNew && isRecentlyPublished(publishedAt))
  const documents = documentsCount && documentsCount > 0 ? documentsCount : 0

  return (
    <article
      className="group/row relative grid min-w-0 scroll-mt-32 gap-x-6 gap-y-2 px-4 py-3.5 text-card-foreground transition-colors focus-within:bg-muted/50 hover:bg-muted/50 sm:grid-cols-[minmax(0,1fr)_9.5rem] lg:scroll-mt-20"
      id={resultId}
    >
      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <TenderStatusTag tone={status.tone} label={status.label} />
          {showNewBadge ? <Badge>New</Badge> : null}
        </div>
        <Heading className="text-sm leading-snug font-medium">
          <Link
            aria-label={`${displayTitle}. ${status.label}.`}
            className="line-clamp-2 text-foreground decoration-foreground/30 underline-offset-2 outline-none group-hover/row:underline after:absolute after:inset-0 after:content-[''] focus-visible:underline"
            href={detailUrl}
            onClick={() =>
              trackUmamiEvent("tender_result_open", {
                active_filters: analytics?.activeFilterCount,
                documents_count: documentsCount || 0,
                has_closing_date: Boolean(closingDate),
                industry: displayIndustry || "unknown",
                is_new: Boolean(isNew),
                page: analytics?.page,
                position: analytics?.position,
                procurement_type: cleanText(procurementType) || "unknown",
                province: displayProvince || "unknown",
              })
            }
          >
            {displayTitle}
          </Link>
        </Heading>
        <ul className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <MetaItem icon={IconBuildingCommunity}>
            {displayBuyer && linkedBuyer ? (
              <Link
                className="relative z-10 truncate font-medium text-foreground/80 underline-offset-2 hover:text-foreground hover:underline"
                href={buyerHref(linkedBuyer)}
              >
                {displayBuyer}
              </Link>
            ) : (
              <span>{displayBuyer || "Buyer not supplied"}</span>
            )}
          </MetaItem>
          {displayProvince ? <MetaItem icon={IconMapPin}>{displayProvince}</MetaItem> : null}
          {displayIndustry ? <MetaItem icon={IconCategory}>{displayIndustry}</MetaItem> : null}
          {documents ? (
            <MetaItem icon={IconFileText}>
              {documents} {documents === 1 ? "document" : "documents"}
            </MetaItem>
          ) : null}
          {displayTenderNumber ? (
            <li className="hidden max-w-56 truncate font-mono text-[0.7rem] md:block">
              {displayTenderNumber}
            </li>
          ) : null}
        </ul>
      </div>

      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs sm:flex-col sm:items-end sm:text-right">
        {closingAt ? (
          <p className="font-medium text-foreground tabular-nums sm:text-sm">
            <span className="sm:hidden">Closes </span>
            {closingDayFormatter.format(closingAt)}
            <span className="font-normal text-muted-foreground sm:block sm:text-xs">
              <span className="sm:hidden">, </span>
              {closingTimeFormatter.format(closingAt)}
            </span>
          </p>
        ) : (
          <p className="font-medium text-muted-foreground">Closing date TBC</p>
        )}
        {published ? (
          <p className="text-xs text-muted-foreground tabular-nums">
            <span aria-hidden="true" className="sm:hidden">· </span>
            Published {publishedFormatter.format(published)}
          </p>
        ) : null}
      </div>
    </article>
  )
}

function MetaItem({
  icon: Icon,
  children,
}: {
  icon: typeof IconMapPin
  children: ReactNode
}) {
  return (
    <li className="inline-flex min-w-0 max-w-full items-center gap-1.5">
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      <span className="flex min-w-0 truncate">{children}</span>
    </li>
  )
}

function cleanText(value?: string | null) {
  const text = value?.trim()
  return text || null
}

function isRecentlyPublished(value?: string | null) {
  if (!value) return false

  const publishedAt = new Date(value)
  if (Number.isNaN(publishedAt.getTime())) return false

  const ageMs = Date.now() - publishedAt.getTime()
  return ageMs >= 0 && ageMs <= NEW_BADGE_WINDOW_MS
}
