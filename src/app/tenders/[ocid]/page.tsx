import { SeoBreadcrumbs } from "@/components/seo-breadcrumbs"
import { PublicFooter } from "@/components/public-footer"
import { TenderListItem, TenderResultList } from "@/components/tender-list-item"
import { PROVINCE_COLLECTIONS, collectionPath } from "@/lib/tenders/directory"
import { buildTenderPath } from "@/lib/tenders/format"
import { getPublicTenderDetail } from "@/lib/tenders/public-detail"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { cache, type ReactNode } from "react"
import Link from "next/link"
import {
  IconAlertTriangle,
  IconArrowLeft,
  IconBuildingCommunity,
  IconCategory,
  IconClock,
  IconDatabaseOff,
  IconFileText,
  IconMapPin,
} from "@tabler/icons-react"
import { TenderStatusTag } from "@/components/tender-status-tag"
import { TrackSignedOutNote } from "@/components/track-signed-out-note"
import { buyerHref } from "@/lib/tenders/directory"
import { getSastDateKey, SAST_TIME_ZONE } from "@/lib/sast-date"
import { parseTenderTimestamp } from "@/lib/tenders/calendar"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { TenderBookmarkButton } from "@/components/tender-bookmark-button"
import { TenderCalendarAction } from "@/components/tender-calendar-action"
import {
  TenderConditionsDisclosure,
  type TenderConditionItem,
} from "@/components/tender-conditions-disclosure"
import { TenderDocuments } from "@/components/tender-documents"
import {
  formatDate,
  formatDateTime,
  formatTenderStatus,
  summarizeTender,
} from "@/lib/tenders/format"
import {
  absoluteUrl,
  cleanText,
  getTenderDescription,
  getTenderLastModified,
  getTenderTitle,
  stringifyJsonLd,
  SITE_NAME,
  documentMimeType,
  publicRobots,
  isTenderIndexable,
} from "@/lib/seo"
import { TenderListingBackLink } from "@/components/tender-listing-return-link"
import { getRelatedTenders, getSimilarTenders } from "@/lib/tenders/query"
import type { TenderDetail, TenderDocument, TenderListingItem } from "@/lib/tenders/types"
import { formatTenderStatusTag, normalizeTenderTitle } from "@/lib/tenders/presentation"
import { formatTenderLocation } from "@/lib/tenders/location"
import { isElapsedTenderTimestamp } from "@/lib/tenders/calendar"

// Cached and refreshed in the background every 15 minutes (ISR), instead of
// rendering on every request. Pages are generated on first request, not at build.
export const revalidate = 900

export function generateStaticParams() {
  return []
}

type TenderPageProps = {
  params: Promise<{ ocid: string }>
}

const getCachedTenderDetail = cache((ocid: string) => getPublicTenderDetail(ocid))

export async function generateMetadata({ params }: TenderPageProps): Promise<Metadata> {
  const { ocid } = await params
  const { tender, documents, configMissing } = await getCachedTenderDetail(ocid)

  if (!tender && !configMissing) notFound()

  if (!tender) {
    return {
      title: configMissing ? "Tender data unavailable" : "Tender not found",
      robots: {
        index: false,
        follow: false,
      },
    }
  }

  const title = getTenderTitle(tender)
  const description = getTenderDescription(tender)
  const canonicalPath = tender.detail_path || `/tenders/${encodeURIComponent(tender.ocid)}`
  const lastModified = getTenderLastModified(tender, documents)

  return {
    title,
    description,
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      title,
      description,
      url: canonicalPath,
      type: "article",
      publishedTime: tender.published_at || undefined,
      modifiedTime: lastModified?.toISOString(),
      images: [absoluteUrl("/opengraph-image.png")],
    },
    robots: publicRobots(isTenderIndexable(tender)),
    twitter: {
      card: "summary_large_image",
      images: [absoluteUrl("/opengraph-image.png")],
      title,
      description,
    },
  }
}

export default async function TenderPage({ params }: TenderPageProps) {
  const { ocid } = await params
  const { tender, documents, configMissing } = await getCachedTenderDetail(ocid)

  if (!tender && !configMissing) notFound()

  if (!tender) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-4xl flex-col gap-4 px-4 py-4 md:px-6">
        <Button asChild className="min-h-11 w-fit" variant="outline">
          <TenderListingBackLink>
            <IconArrowLeft data-icon="inline-start" />
            Tenders
          </TenderListingBackLink>
        </Button>
        <Alert>
          <IconDatabaseOff />
          <AlertTitle>Tender data unavailable</AlertTitle>
          <AlertDescription>
            We couldn’t load this tender. Please try again shortly.
          </AlertDescription>
        </Alert>
      </main>
    )
  }

  const description = normalizeTenderTitle(getPrimaryDescription(tender)) || "Tender notice"
  const buyer = getPrimaryBuyer(tender)
  const canonicalPath = tender.detail_path || `/tenders/${encodeURIComponent(tender.ocid)}`
  const canonicalUrl = absoluteUrl(canonicalPath)
  const location = formatTenderLocation(tender)
  const hasBriefing = hasMeaningfulBriefing(tender)
  const conditionItems = getConditionItems(tender)
  const hasContact = hasMeaningfulContact(tender)
  const originalTenderUrl = getVerifiedOriginalTenderUrl(tender.original_source_url)
  const sourceLabel =
    getMeaningfulText(tender.source_label).replace(/^source\s*:\s*/i, "") ||
    "National Treasury eTenders"
  const jsonLd = buildTenderJsonLd(tender, documents)
  const provinceCollection = PROVINCE_COLLECTIONS.find((item) => item.province === tender.province)
  const related = await getRelatedTenders(tender)
  const closed = formatTenderStatus(tender) === "closed"

  const similar = await getSimilarTenders(tender)
  const calendarTender = {
    ocid: tender.ocid,
    tenderNumber: getMeaningfulText(tender.tender_no) || "Tender notice",
    description,
    buyer,
    canonicalUrl,
    closingAt: tender.closing_at,
    briefingAt: hasBriefing ? tender.briefing_datetime : null,
    briefingVenue: getMeaningfulText(tender.briefing_venue),
    briefingCompulsory: tender.compulsory_briefing,
  }

  return (
    <div className="min-h-screen bg-background">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: stringifyJsonLd(jsonLd) }}
      />
      <header className="border-b bg-background">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-4 sm:py-6 md:px-6">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <SeoBreadcrumbs
              items={[
                { name: "Discover", path: "/" },
                ...(provinceCollection
                  ? [{ name: provinceCollection.name, path: collectionPath(provinceCollection) }]
                  : [{ name: "Browse tenders", path: "/tenders" }]),
                { name: tender.tender_no || "Tender notice", path: canonicalPath },
              ]}
            />
            <Button asChild className="h-8 w-fit px-1 sm:h-7" size="sm" variant="ghost">
              <TenderListingBackLink>
                <IconArrowLeft data-icon="inline-start" />
                Back to results
              </TenderListingBackLink>
            </Button>
          </div>

          <div className="flex min-w-0 max-w-4xl flex-col gap-2">
            <TenderReference tender={tender} />
            <h1 className="break-words text-xl font-semibold leading-snug tracking-tight sm:text-2xl">{description}</h1>
            <TenderHeaderMeta tender={tender} buyer={buyer} />
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 md:px-6 lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-12 lg:py-8">
        <div className="min-w-0 lg:sticky lg:top-16 lg:col-start-2 lg:row-start-1">
          <TenderActionRail
            tender={tender}
            calendarTender={calendarTender}
            documentsCount={documents.length}
          />
        </div>

        <div className="flex min-w-0 flex-col gap-8 lg:col-start-1 lg:row-start-1">
          <TenderTimeline tender={tender} />
          <div
            id="tender-documents"
            tabIndex={-1}
            className="min-w-0 scroll-mt-20 outline-none"
          >
            <TenderDocuments documents={documents} sourceUrl={originalTenderUrl} tender={tender} closed={closed} />
          </div>
          <TenderOverview tender={tender} />
          {location ? (
            <section aria-labelledby="delivery-heading" className="flex min-w-0 flex-col gap-2">
              <h2 id="delivery-heading" className="text-base font-semibold">
                Delivery location
              </h2>
              <p className="break-words text-sm leading-6">{location}</p>
            </section>
          ) : null}
          {hasBriefing ? <TenderBriefing tender={tender} /> : null}
          {conditionItems.length > 0 ? <TenderConditions items={conditionItems} /> : null}
          {hasContact ? <TenderContact tender={tender} /> : null}
          <footer className="border-t pt-4 text-xs text-muted-foreground">
            <div className="flex min-w-0 flex-col gap-0.5">
              <p>Source: {sourceLabel}</p>
              {formatAvailableDate(tender.modified_at) ? (
                <p>Last updated {formatDate(tender.modified_at)}</p>
              ) : null}
            </div>
          </footer>
        </div>
      </main>
      {related.length || similar.length ? (
        <div className="border-t">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8 md:px-6">
            {related.length ? (
              <RelatedSection
                id="related-buyer"
                title={`More open tenders from ${buyer || tender.buyer_name}`}
                items={related}
              />
            ) : null}
            {similar.length ? (
              <RelatedSection
                id="related-similar"
                title="Similar open tenders"
                description={[tender.industry, tender.province].filter(Boolean).join(" · ")}
                items={similar}
              />
            ) : null}
          </div>
        </div>
      ) : null}
      <PublicFooter />
    </div>
  )
}

function RelatedSection({
  id,
  title,
  description,
  items,
}: {
  id: string
  title: string
  description?: string
  items: TenderListingItem[]
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id={id} className="text-base font-semibold">
          {title}
        </h2>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
      <TenderResultList>
        {items.map((item) => (
          <TenderListItem
            headingLevel="h3"
            key={item.ocid}
            detailUrl={item.detail_path || buildTenderPath(item.ocid)}
            title={item.bid_description || item.title_snippet || item.title}
            buyer={item.buyer_name}
            buyerName={item.buyer_name}
            tenderNumber={item.tender_no}
            province={item.province}
            industry={item.industry}
            documentsCount={item.documents_count}
            publishedAt={item.published_at}
            closingDate={item.closing_at}
          />
        ))}
      </TenderResultList>
    </section>
  )
}

function TenderHeaderMeta({ tender, buyer }: { tender: TenderDetail; buyer: string }) {
  const buyerName = getMeaningfulText(tender.buyer_name)
  const province = getMeaningfulText(tender.province)
  const industry = getMeaningfulText(tender.industry)
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
      {buyer ? (
        <li className="inline-flex min-w-0 items-center gap-1.5">
          <IconBuildingCommunity aria-hidden="true" className="size-4 shrink-0" />
          <Link
            href={buyerHref(buyerName || buyer)}
            className="min-w-0 break-words text-foreground underline-offset-4 hover:underline"
          >
            {buyer}
          </Link>
        </li>
      ) : null}
      {province ? (
        <li className="inline-flex items-center gap-1.5">
          <IconMapPin aria-hidden="true" className="size-4 shrink-0" />
          {province}
        </li>
      ) : null}
      {industry ? (
        <li className="inline-flex min-w-0 items-center gap-1.5">
          <IconCategory aria-hidden="true" className="size-4 shrink-0" />
          <span className="min-w-0 break-words">{industry}</span>
        </li>
      ) : null}
    </ul>
  )
}

const railDayFormatter = new Intl.DateTimeFormat("en-ZA", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: SAST_TIME_ZONE,
})
const railTimeFormatter = new Intl.DateTimeFormat("en-ZA", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: SAST_TIME_ZONE,
})

// The right rail: deadline in large type, one status tag, one primary action
// (track the bid), the calendar, and a quiet note for signed-out visitors.
function TenderActionRail({
  tender,
  calendarTender,
  documentsCount,
}: {
  tender: TenderDetail
  calendarTender: React.ComponentProps<typeof TenderCalendarAction>["tender"]
  documentsCount: number
}) {
  const closingAt = parseTenderTimestamp(tender.closing_at)
  const isClosed = formatTenderStatus(tender) === "closed"
  const status =
    isClosed && !closingAt ? { tone: "closed" as const, label: "Closed" } : formatTenderStatusTag(tender.closing_at)
  return (
    <Card aria-label="Deadline and actions" role="region">
      <CardHeader>
        <CardDescription className="flex items-center gap-1.5">
          <IconClock aria-hidden="true" className="size-3.5" />
          {isClosed ? "Closed" : "Closing deadline"}
        </CardDescription>
        <CardTitle className="text-base tabular-nums">
          {closingAt ? railDayFormatter.format(closingAt) : "Not supplied"}
        </CardTitle>
        {closingAt ? (
          <p className="text-xs text-muted-foreground tabular-nums">
            {railTimeFormatter.format(closingAt)} SAST
          </p>
        ) : null}
        <CardAction>
          <TenderStatusTag tone={status.tone} label={status.label} />
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {isClosed ? (
          <p className="text-xs text-muted-foreground">
            This tender has closed. Details and documents are available for reference.
          </p>
        ) : null}
        <TenderBookmarkButton ocid={tender.ocid} rail secondary={isClosed} />
        <TenderCalendarAction tender={calendarTender} block />
        {documentsCount ? (
          <Button asChild variant="ghost" size="sm" className="w-full">
            <a href="#tender-documents">
              <IconFileText data-icon="inline-start" />
              {documentsCount} tender {documentsCount === 1 ? "document" : "documents"}
            </a>
          </Button>
        ) : null}
      </CardContent>
      <TrackSignedOutNoteFooter />
    </Card>
  )
}

function TrackSignedOutNoteFooter() {
  return (
    <CardFooter className="empty:hidden">
      <TrackSignedOutNote />
    </CardFooter>
  )
}

type TimelineEvent = { label: string; detail?: string; at: Date; withTime: boolean }

// The page is cached for up to 15 minutes, so "past" and "next" are as of the
// render, like the status tag.
function orderTimeline(events: TimelineEvent[], now = Date.now()) {
  events.sort((left, right) => left.at.getTime() - right.at.getTime())
  return { now, nextIndex: events.findIndex((event) => event.at.getTime() > now) }
}

// Published, briefing and closing as a short vertical timeline. Past steps are
// muted; the next upcoming step is marked.
function TenderTimeline({ tender }: { tender: TenderDetail }) {
  const events: TimelineEvent[] = []
  const published = parseTenderTimestamp(tender.published_at)
  if (published) events.push({ label: "Published", at: published, withTime: false })
  const briefing = parseTenderTimestamp(tender.briefing_datetime)
  if (briefing)
    events.push({
      label: tender.compulsory_briefing ? "Compulsory briefing" : "Briefing",
      detail: getMeaningfulText(tender.briefing_venue) && !getHttpUrl(getMeaningfulText(tender.briefing_venue))
        ? getMeaningfulText(tender.briefing_venue)
        : undefined,
      at: briefing,
      withTime: true,
    })
  const closing = parseTenderTimestamp(tender.closing_at)
  if (closing) events.push({ label: "Closing deadline", at: closing, withTime: true })
  const opening = parseTenderTimestamp(tender.opening_at)
  if (opening && closing && getSastDateKey(opening) !== getSastDateKey(closing))
    events.push({ label: "Bid opening", at: opening, withTime: false })
  if (events.length < 2) return null
  const { now, nextIndex } = orderTimeline(events)

  return (
    <section aria-labelledby="timeline-heading" className="flex min-w-0 flex-col gap-3">
      <h2 id="timeline-heading" className="text-base font-semibold">
        Key dates
      </h2>
      <ol className="flex flex-col">
        {events.map((event, index) => {
          const past = event.at.getTime() <= now
          const next = index === nextIndex
          return (
            <li key={event.label} className="relative grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-3 pb-3 last:pb-0">
              {index < events.length - 1 ? (
                <span aria-hidden="true" className="absolute top-4 bottom-0 left-[0.5625rem] w-px bg-border" />
              ) : null}
              <span
                aria-hidden="true"
                className={cn(
                  "relative mt-1 size-3 justify-self-center rounded-full border-2",
                  past
                    ? "border-muted-foreground/40 bg-muted-foreground/40"
                    : next
                      ? "border-foreground bg-background"
                      : "border-muted-foreground/50 bg-background"
                )}
              />
              <div className="flex min-w-0 flex-col">
                <p className="text-xs text-muted-foreground">
                  {event.label}
                  {next ? <span className="sr-only"> (next)</span> : null}
                </p>
                <p className={cn("text-sm leading-6 tabular-nums", past && "text-muted-foreground")}>
                  {event.withTime ? formatDateTime(event.at.toISOString()) : formatDate(event.at.toISOString())}
                </p>
                {event.detail ? (
                  <p className="text-sm break-words text-muted-foreground">{event.detail}</p>
                ) : null}
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

function buildTenderJsonLd(tender: TenderDetail, documents: TenderDocument[]) {
  const canonicalUrl = absoluteUrl(
    tender.detail_path || `/tenders/${encodeURIComponent(tender.ocid)}`
  )
  const title = getTenderTitle(tender)
  const description = getTenderDescription(tender)
  const lastModified = getTenderLastModified(tender, documents)
  const buyer = cleanText(tender.buyer_name || tender.department)

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": canonicalUrl,
        url: canonicalUrl,
        name: title,
        description,
        inLanguage: "en-ZA",
        datePublished: tender.published_at || undefined,
        dateModified: lastModified?.toISOString(),
        isPartOf: {
          "@type": "WebSite",
          name: SITE_NAME,
          "@id": `${absoluteUrl("/")}#website`,
          url: absoluteUrl("/"),
        },
      },
      {
        "@type": "CreativeWork",
        "@id": `${canonicalUrl}#tender-notice`,
        name: title,
        headline: tender.tender_no || title,
        description: summarizeTender(tender),
        identifier: tender.tender_no || tender.ocid,
        datePublished: tender.published_at || undefined,
        dateModified: lastModified?.toISOString(),
        expires: tender.closing_at || undefined,
        about: [
          tender.industry,
          tender.procurement_category,
          tender.procurement_method_details,
        ].filter(Boolean),
        provider: buyer
          ? {
              "@type": "Organization",
              name: buyer,
            }
          : undefined,
        spatialCoverage: tender.province
          ? {
              "@type": "Place",
              name: tender.province,
              address: [tender.address_line, tender.city, tender.postal_code]
                .filter(Boolean)
                .join(", "),
            }
          : undefined,
        mainEntityOfPage: canonicalUrl,
      },
      documents.length
        ? {
            "@type": "ItemList",
            "@id": `${canonicalUrl}#documents`,
            name: `${title} documents`,
            itemListElement: documents.map((document, index) => ({
              "@type": "ListItem",
              position: index + 1,
              item: {
                "@type": "DigitalDocument",
                name: document.document_title || document.file_name || "Tender document",
                url: document.document_url,
                encodingFormat: documentMimeType(document.file_extension),
                datePublished: document.date_published || undefined,
                dateModified: document.date_modified || undefined,
              },
            })),
          }
        : undefined,
    ].filter(Boolean),
  }
}

function TenderReference({ tender }: { tender: TenderDetail }) {
  const reference = getMeaningfulText(tender.tender_no)
  const type = getMeaningfulText(tender.procurement_method_details) || getMeaningfulText(tender.tender_type)
  if (!reference && !type) return null
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      {type ? <Badge variant="secondary">{type}</Badge> : null}
      {reference ? (
        <p className="min-w-0 break-all font-mono text-xs text-muted-foreground">{reference}</p>
      ) : null}
    </div>
  )
}

function TenderOverview({ tender }: { tender: TenderDetail }) {
  const type = getMeaningfulText(tender.tender_type)
  const industry = getMeaningfulText(tender.industry)
  const category = getMeaningfulText(tender.procurement_category)
  const method = getMeaningfulText(tender.procurement_method_details)
  const facts = [
    type ? { label: "Tender type", value: type } : null,
    getMeaningfulText(tender.province)
      ? { label: "Province", value: getMeaningfulText(tender.province) }
      : null,
    industry ? { label: "Industry", value: industry } : null,
    category && !areEquivalent(category, industry)
      ? { label: "Procurement category", value: category }
      : null,
    method && !areEquivalent(method, type) ? { label: "Procurement method", value: method } : null,
  ].filter((fact) => fact !== null)

  return (
    <section aria-labelledby="overview-heading" className="flex min-w-0 flex-col gap-2">
      <h2 id="overview-heading" className="text-base font-semibold">
        Tender details
      </h2>
      {facts.length ? (
        <dl className="grid grid-cols-2 gap-x-6 gap-y-2">
          {facts.map((fact) => (
            <DetailItem key={fact.label} label={fact.label} value={fact.value} />
          ))}
        </dl>
      ) : (
        <p className="text-sm text-muted-foreground">
          Additional bid details were not supplied. Check the tender documents or original notice.
        </p>
      )}
    </section>
  )
}

function TenderBriefing({ tender }: { tender: TenderDetail }) {
  const date = formatAvailableDate(tender.briefing_datetime, true)
  const venue = getMeaningfulText(tender.briefing_venue)
  const ended = isElapsedTenderTimestamp(tender.briefing_datetime)
  const venueUrl = getHttpUrl(venue)
  const facts = [
    date ? { label: "Date and time", value: date } : null,
    venue
      ? {
          label: "Venue",
          value: venueUrl ? (
            <a
              className="underline underline-offset-4"
              href={venueUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {ended ? "View online briefing link" : "Join online briefing"}
            </a>
          ) : (
            venue
          ),
        }
      : null,
  ].filter((fact) => fact !== null)
  const content = facts.length ? (
    <dl className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
      {facts.map((fact) => (
        <DetailItem key={fact.label} label={fact.label} value={fact.value} />
      ))}
    </dl>
  ) : (
    <p className="text-sm text-muted-foreground">
      A briefing session applies. Date and venue were not supplied.
    </p>
  )

  if (tender.compulsory_briefing) {
    return (
      <Alert>
        <IconAlertTriangle />
        <AlertTitle>
          <h2 className="text-base font-semibold">
            {ended ? "Compulsory briefing — ended" : "Compulsory briefing"}
          </h2>
        </AlertTitle>
        <AlertDescription>{content}</AlertDescription>
      </Alert>
    )
  }

  return (
    <section className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-base font-semibold">{ended ? "Briefing — ended" : "Briefing"}</h2>
        {tender.compulsory_briefing === false ? (
          <Badge variant="outline">Non-compulsory</Badge>
        ) : null}
      </div>
      {content}
    </section>
  )
}

function TenderConditions({ items }: { items: TenderConditionItem[] }) {
  const isLong =
    items.reduce((length, item) => length + item.value.length, 0) > 900 ||
    items.some((item) => item.value.length > 700 || item.value.split("\n").length > 8)

  return (
    <section className="flex min-w-0 flex-col gap-2">
      <h2 className="text-base font-semibold">Conditions</h2>
      {isLong ? <TenderConditionsDisclosure items={items} /> : <ConditionItems items={items} />}
    </section>
  )
}

function ConditionItems({ items }: { items: TenderConditionItem[] }) {
  return (
    <dl className="flex flex-col gap-3">
      {items.map((item) => (
        <div className="flex min-w-0 flex-col gap-0.5" key={item.label}>
          <dt className="text-xs font-medium text-muted-foreground">{item.label}</dt>
          <dd className="whitespace-pre-line break-words text-sm leading-6">{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}

function TenderContact({ tender }: { tender: TenderDetail }) {
  const person = getMeaningfulText(tender.contact_person)
  const role = getMeaningfulText(tender.contact_role)
  const email = getMeaningfulText(tender.contact_email)
  const emailTarget = getEmailTarget(email)
  const telephone = getMeaningfulText(tender.contact_tel)
  const telephoneTarget = getTelephoneTarget(telephone)

  return (
    <section className="flex min-w-0 flex-col gap-2">
      <h2 className="text-base font-semibold">Contact</h2>
      <dl className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
        {person ? <DetailItem label="Contact person" value={person} /> : null}
        {role && !areEquivalent(role, person) ? <DetailItem label="Role" value={role} /> : null}
        {emailTarget ? (
          <DetailItem
            label="Email"
            value={
              <a
                className="break-all underline underline-offset-4"
                data-umami-event="tender_contact_email_click"
                data-umami-event-context="contact"
                data-umami-event-ocid={tender.ocid}
                href={`mailto:${emailTarget}`}
              >
                {email}
              </a>
            }
          />
        ) : null}
        {telephoneTarget ? (
          <DetailItem
            label="Telephone"
            value={
              <a
                className="underline underline-offset-4"
                data-umami-event="tender_contact_tel_click"
                data-umami-event-context="contact"
                data-umami-event-ocid={tender.ocid}
                href={`tel:${telephoneTarget}`}
              >
                {telephone}
              </a>
            }
          />
        ) : null}
      </dl>
    </section>
  )
}

function DetailItem({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="break-words text-sm leading-6">{value}</dd>
    </div>
  )
}

function getPrimaryDescription(tender: TenderDetail) {
  return (
    getMeaningfulText(tender.bid_description) ||
    getMeaningfulText(tender.title) ||
    getMeaningfulText(tender.title_snippet) ||
    "Tender notice"
  )
}

function getPrimaryBuyer(tender: TenderDetail) {
  const buyer = getMeaningfulText(tender.buyer_name)
  const department = getMeaningfulText(tender.department)

  if (!buyer) return department
  if (!department) return buyer
  if (areEquivalent(buyer, department)) {
    return buyer.length >= department.length ? buyer : department
  }

  return department
}

function getConditionItems(tender: TenderDetail) {
  const specialConditions = getMeaningfulText(tender.special_conditions)
    ? tender.special_conditions!.trim()
    : ""
  const eligibilityNotes = getMeaningfulText(tender.eligibility_notes)
    ? tender.eligibility_notes!.trim()
    : ""

  if (!specialConditions && !eligibilityNotes) return []
  if (!specialConditions) {
    return [{ label: "Eligibility", value: eligibilityNotes }]
  }
  if (!eligibilityNotes) {
    return [{ label: "Special conditions", value: specialConditions }]
  }

  const normalizedSpecial = normalizeForComparison(specialConditions)
  const normalizedEligibility = normalizeForComparison(eligibilityNotes)

  if (normalizedSpecial.includes(normalizedEligibility)) {
    return [{ label: "Special conditions", value: specialConditions }]
  }
  if (normalizedEligibility.includes(normalizedSpecial)) {
    return [{ label: "Eligibility", value: eligibilityNotes }]
  }

  return [
    { label: "Special conditions", value: specialConditions },
    { label: "Eligibility", value: eligibilityNotes },
  ]
}

function hasMeaningfulBriefing(tender: TenderDetail) {
  return Boolean(
    tender.briefing_session === true ||
      tender.compulsory_briefing === true ||
      formatAvailableDate(tender.briefing_datetime, true) ||
      getMeaningfulText(tender.briefing_venue)
  )
}

function hasMeaningfulContact(tender: TenderDetail) {
  const person = getMeaningfulText(tender.contact_person)
  const role = getMeaningfulText(tender.contact_role)
  const emailTarget = getEmailTarget(getMeaningfulText(tender.contact_email))
  const telephoneTarget = getTelephoneTarget(getMeaningfulText(tender.contact_tel))

  return Boolean(person || (role && !areEquivalent(role, person)) || emailTarget || telephoneTarget)
}

function formatAvailableDate(value?: string | null, includeTime = false) {
  if (!value) return ""

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""

  return includeTime ? formatDateTime(value) : formatDate(value)
}

function getHttpUrl(value: string) {
  try {
    const url = new URL(value)
    return ["https:", "http:"].includes(url.protocol) ? url.toString() : ""
  } catch {
    return ""
  }
}

function getVerifiedOriginalTenderUrl(value?: string | null) {
  const candidate = getMeaningfulText(value)
  if (!candidate) return ""

  try {
    const url = new URL(candidate)
    const isEtendersHost =
      url.hostname === "etenders.gov.za" || url.hostname.endsWith(".etenders.gov.za")

    return ["http:", "https:"].includes(url.protocol) && isEtendersHost ? url.toString() : ""
  } catch {
    return ""
  }
}

function getEmailTarget(value: string) {
  return value.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] || ""
}

function getTelephoneTarget(value: string) {
  const candidate = value.match(/\+?\d(?:[\d\s().-]{5,}\d)?/)?.[0] || ""
  let normalized = candidate.replace(/[^\d+]/g, "").replace(/(?!^)\+/g, "")

  if (normalized.startsWith("00")) normalized = `+${normalized.slice(2)}`

  const digits = normalized.replace(/\D/g, "")
  return digits.length >= 7 && !/^0+$/.test(digits) ? normalized : ""
}

function getMeaningfulText(value?: string | null) {
  const candidate = cleanText(value)

  return ["not supplied", "not applicable", "n/a", "none", "-"].includes(
    candidate.toLocaleLowerCase("en-ZA")
  )
    ? ""
    : candidate
}

function areEquivalent(first: string, second: string) {
  if (!first || !second) return false
  return normalizeForComparison(first) === normalizeForComparison(second)
}

function normalizeForComparison(value: string) {
  return value
    .toLocaleLowerCase("en-ZA")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
}
