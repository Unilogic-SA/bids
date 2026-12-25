"use client"

import Link from "next/link"
import { useEffect, useSyncExternalStore, type ReactNode } from "react"
import { IconBuildingFactory2, IconMapPin } from "@tabler/icons-react"

import { Badge } from "@/components/ui/badge"
import { StatusLabel } from "@/components/workspace/stage-presentation"
import { useWorkspace } from "@/components/workspace/workspace-provider"
import { trackUmamiEvent } from "@/lib/analytics"
import { parseTenderTimestamp } from "@/lib/tenders/timestamp"
import { formatClosingUrgency, normalizeTenderTitle } from "@/lib/tenders/presentation"
import { SAST_TIME_ZONE } from "@/lib/sast-date"
import { cn } from "@/lib/utils"

const NEW_BADGE_WINDOW_MS = 48 * 60 * 60 * 1_000

const noSubscription = () => () => {}
const LOADED_AT = Date.now()

/**
 * The time to count down from. Pages are cached, so the HTML can be hours old by
 * the time a browser gets it. The first render repeats the server's time, or React
 * finds "Closing in 5 hours" where it expects 4 and draws the whole page again.
 * The real time follows straight after.
 */
function useRenderTime(renderedAt: number) {
  return useSyncExternalStore(
    noSubscription,
    () => Math.max(renderedAt, LOADED_AT),
    () => renderedAt
  )
}

const closingDateFormatter = new Intl.DateTimeFormat("en-ZA", {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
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
      className={cn("flex flex-col divide-y overflow-hidden rounded-xl bg-card ring-1 ring-border", className)}
    >
      {children}
    </section>
  )
}

/**
 * Where the team's bid on this tender stands, or undefined when they have none.
 * All the rows on a page share one request, sent only for signed-in people. An
 * archived bid shows nothing, as the Save button on the tender's page treats it.
 */
function useBidLook(ocid: string) {
  const { register, status } = useWorkspace()
  useEffect(() => register(ocid), [register, ocid])
  const { bid } = status(ocid)
  return bid?.archived_at ? undefined : bid?.look
}

type TenderListItemProps = {
  ocid: string
  headingLevel?: "h2" | "h3"
  title?: string | null
  buyer?: string | null
  province?: string | null
  industry?: string | null
  procurementType?: string | null
  documentsCount?: number | null
  tenderNumber?: string | null
  closingDate?: string | null
  isNew?: boolean | null
  publishedAt?: string | null
  /** When the server rendered this row (Date.now()). */
  renderedAt: number
  detailUrl: string
  resultId?: string
  analytics?: {
    activeFilterCount: number
    page: number
    position: number
  }
}

export function TenderListItem({
  ocid,
  headingLevel = "h2",
  title,
  buyer,
  province,
  industry,
  procurementType,
  documentsCount,
  tenderNumber,
  closingDate,
  isNew,
  publishedAt,
  renderedAt,
  detailUrl,
  resultId,
  analytics,
}: TenderListItemProps) {
  const now = useRenderTime(renderedAt)
  const look = useBidLook(ocid)
  const Heading = headingLevel
  const displayTenderNumber = cleanText(tenderNumber)
  const displayTitle =
    normalizeTenderTitle(cleanText(title)) ||
    (displayTenderNumber ? `Untitled notice (${displayTenderNumber})` : "Untitled notice")
  const displayBuyer = cleanText(buyer) || "Buyer not supplied"
  const displayProvince = cleanText(province)
  const displayIndustry = cleanText(industry)
  const closing = formatClosingUrgency(closingDate, now)
  const closingAt = parseTenderTimestamp(closingDate)
  const showDate = closingAt && (closing.tone === "urgent" || closing.tone === "soon")
  const showNewBadge = Boolean(isNew && isRecentlyPublished(publishedAt, now))

  return (
    <Link
      aria-label={`${displayTitle}. ${closing.label}.${look ? ` In your workspace: ${look.label}.` : ""}`}
      className="group grid min-w-0 scroll-mt-32 gap-x-6 gap-y-2 px-4 py-3.5 text-card-foreground outline-none transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset sm:grid-cols-[minmax(0,1fr)_9.5rem] lg:scroll-mt-20"
      href={detailUrl}
      id={resultId}
      onClick={() =>
        trackUmamiEvent("tender_result_open", {
          active_filters: analytics?.activeFilterCount,
          documents_count: documentsCount || 0,
          has_closing_date: Boolean(closingDate),
          industry: cleanText(industry) || "unknown",
          is_new: Boolean(isNew),
          page: analytics?.page,
          position: analytics?.position,
          procurement_type: cleanText(procurementType) || "unknown",
          province: cleanText(province) || "unknown",
        })
      }
    >
      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
          {showNewBadge ? <Badge>New</Badge> : null}
          <p className="min-w-0 truncate font-medium text-foreground/80">{displayBuyer}</p>
          {displayTenderNumber ? (
            <p className="hidden max-w-[40%] shrink-0 truncate font-mono text-[0.7rem] md:block">
              {displayTenderNumber}
            </p>
          ) : null}
          {/* As tall as the text beside it, so nothing moves when it arrives. */}
          {look ? (
            <StatusLabel
              look={look}
              className="ml-auto max-w-1/2 shrink-0 gap-1.5 font-medium text-foreground/80"
            />
          ) : null}
        </div>
        <Heading className="line-clamp-2 text-sm font-medium leading-snug text-foreground decoration-foreground/30 underline-offset-2 group-hover:underline">
          {displayTitle}
        </Heading>
        {displayProvince || displayIndustry ? (
          <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {displayProvince ? (
              <span className="inline-flex min-w-0 items-center gap-1">
                <IconMapPin aria-hidden="true" className="size-3.5 shrink-0" />
                <span className="truncate">{displayProvince}</span>
              </span>
            ) : null}
            {displayIndustry ? (
              <span className="inline-flex min-w-0 items-center gap-1">
                <IconBuildingFactory2 aria-hidden="true" className="size-3.5 shrink-0" />
                <span className="truncate">{displayIndustry}</span>
              </span>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="flex items-baseline gap-2 sm:flex-col sm:items-end sm:gap-0.5 sm:text-right">
        <p className={cn("text-xs font-medium", closing.tone === "open" ? "text-foreground" : closing.className)}>
          {closing.label}
        </p>
        {showDate ? (
          <p className="text-xs tabular-nums text-muted-foreground">
            {closingDateFormatter.format(closingAt)}
          </p>
        ) : null}
      </div>
    </Link>
  )
}

function cleanText(value?: string | null) {
  const text = value?.trim()
  return text || null
}

function isRecentlyPublished(value: string | null | undefined, now: number) {
  if (!value) return false

  const publishedAt = new Date(value)
  if (Number.isNaN(publishedAt.getTime())) return false

  const ageMs = now - publishedAt.getTime()
  return ageMs >= 0 && ageMs <= NEW_BADGE_WINDOW_MS
}
