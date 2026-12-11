import Image from "next/image"
import Link from "next/link"
import {
  IconCalendarTime,
  IconChecklist,
  IconChevronRight,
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

// Stock photography from Unsplash for now. The topic icon stays underneath as a
// fallback for a guide without a photo or one that fails to load.
const unsplash = (id: string) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=800&q=80`
const GUIDE_PHOTOS: Record<string, string> = {
  "tender-response-checklist": unsplash("1450101499163-c8848c66ca85"),
  "reading-a-tender-notice": unsplash("1554224155-6726b3ff858f"),
  "rfq-vs-rfp": unsplash("1454165804606-c3d57bc86b40"),
  "closing-dates-and-briefings": unsplash("1506784983877-45594efa4cbe"),
}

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

export function GuideCover({ slug, className }: { slug: string; className?: string }) {
  const GuideIcon = GUIDE_ICONS[slug] ?? IconFileText
  const photo = GUIDE_PHOTOS[slug]
  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-muted/60",
        className
      )}
    >
      <GuideIcon
        stroke={1.25}
        className="size-12 text-muted-foreground transition-transform duration-500 ease-out group-hover:scale-110 group-focus-visible:scale-110 motion-reduce:transition-none"
      />
      {photo ? (
        <Image
          src={photo}
          alt=""
          fill
          sizes="(min-width: 640px) 208px, 100vw"
          className="object-cover transition-transform duration-500 ease-out group-hover:scale-105 group-focus-visible:scale-105 motion-reduce:transition-none"
        />
      ) : null}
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
  return (
    <Link
      href={guidePath(guide.slug)}
      className="group block rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:ring-offset-4 focus-visible:ring-offset-background"
    >
      <article
        className={cn(
          "flex gap-4",
          compact ? "items-center" : "flex-col sm:flex-row sm:items-center sm:gap-5"
        )}
      >
        <GuideCover
          slug={guide.slug}
          className={compact ? "h-20 w-24 [&_svg]:size-8" : "h-44 w-full sm:h-36 sm:w-48"}
        />
        <div className="min-w-0 grow">
          {compact ? null : <GuideMeta guide={guide} className="mb-2" />}
          <Heading
            className={cn(
              "font-semibold tracking-tight text-foreground underline-offset-4 group-hover:underline",
              compact ? "text-sm leading-6" : "text-lg leading-7"
            )}
          >
            {guide.title}
          </Heading>
          <p
            className={cn(
              "text-sm leading-6 text-muted-foreground",
              compact ? "mt-0.5 line-clamp-2" : "mt-2"
            )}
          >
            {guide.description}
          </p>
          {compact ? null : (
            <span className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary dark:text-foreground">
              Read guide
              <IconChevronRight
                aria-hidden="true"
                className="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
              />
            </span>
          )}
        </div>
      </article>
    </Link>
  )
}
