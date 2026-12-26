import Link from "next/link"
import {
  IconCalendarTime,
  IconChecklist,
  IconCrane,
  IconDatabase,
  IconFileCertificate,
  IconFileSearch,
  IconFileText,
  IconForms,
  IconReceiptTax,
  IconScale,
  type Icon,
} from "@tabler/icons-react"

import { cn } from "@/lib/utils"
import { formatGuideDate, guidePath, guideReadingMinutes, type Guide } from "@/lib/tenders/guides"

const GUIDE_ICONS: Record<string, Icon> = {
  "tender-response-checklist": IconChecklist,
  "reading-a-tender-notice": IconFileSearch,
  "rfq-vs-rfp": IconScale,
  "closing-dates-and-briefings": IconCalendarTime,
  "csd-registration": IconDatabase,
  "tax-compliance-status-pin": IconReceiptTax,
  "cidb-registration": IconCrane,
  "sbd-forms": IconForms,
  "bbbee-sworn-affidavit": IconFileCertificate,
}

/** Every guide gets the same mark: its topic icon in an outlined tile. */
export function GuideCover({ slug, className }: { slug: string; className?: string }) {
  const GuideIcon = GUIDE_ICONS[slug] ?? IconFileText
  return (
    <div
      aria-hidden="true"
      className={cn("flex shrink-0 items-center justify-center rounded-lg border bg-card", className)}
    >
      <GuideIcon stroke={1.5} className="size-5 text-muted-foreground" />
    </div>
  )
}

export function GuideMeta({ guide, className }: { guide: Guide; className?: string }) {
  return (
    <p className={cn("flex items-center gap-2 text-xs text-muted-foreground", className)}>
      <time dateTime={guide.updated}>{formatGuideDate(guide.updated)}</time>
      <span aria-hidden="true" className="size-1 rounded-full bg-border" />
      <span>{guideReadingMinutes(guide)} min read</span>
    </p>
  )
}

export function GuideCard({
  guide,
  headingLevel = "h2",
  compact = false,
}: {
  guide: Guide
  headingLevel?: "h2" | "h3"
  compact?: boolean
}) {
  const Heading = headingLevel
  // A plain text row: the whole row is the link and the title underlines on hover.
  return (
    <Link
      href={guidePath(guide.slug)}
      className={cn(
        "group block rounded-lg outline-none transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50",
        compact ? "-mx-2 px-2 py-1" : "rounded-none px-4 py-3.5 focus-visible:ring-inset"
      )}
    >
      <article className="min-w-0">
        <Heading
          className={cn(
            "font-semibold tracking-tight text-foreground underline-offset-4 group-hover:underline",
            compact ? "text-sm leading-6" : "text-base leading-6"
          )}
        >
          {guide.title}
        </Heading>
        <p className={cn("text-sm leading-6 text-muted-foreground", compact ? "line-clamp-2" : "mt-0.5")}>
          {guide.description}
        </p>
        {compact ? null : <GuideMeta guide={guide} className="mt-1.5" />}
      </article>
    </Link>
  )
}
