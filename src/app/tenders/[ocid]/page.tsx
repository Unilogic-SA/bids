import { SeoBreadcrumbs } from "@/components/seo-breadcrumbs"
import { PublicFooter } from "@/components/public-footer"
import { TenderListItem, TenderResultList } from "@/components/tender-list-item"
import { renderTime } from "@/lib/render-time"
import { PROVINCE_COLLECTIONS, buyerPath, collectionPath } from "@/lib/tenders/directory"
import { buyerForTender } from "@/lib/tenders/buyer-query"
import { buildTenderAbout } from "@/lib/tenders/tender-about"
import { responseGuideLinks } from "@/lib/tenders/response-guides"
import { buildTenderPath } from "@/lib/tenders/format"
import { getPublicTenderDetail } from "@/lib/tenders/public-detail"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { cache, type ReactNode } from "react"
import { IconAlertTriangle, IconClock, IconDatabaseOff } from "@tabler/icons-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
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
  statusLabel,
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
import { PageTrail } from "@/components/navigation/page-trail"
import { getRelatedTenders } from "@/lib/tenders/query"
import type { TenderDetail, TenderDocument } from "@/lib/tenders/types"
import { formatClosingUrgency, normalizeTenderTitle } from "@/lib/tenders/presentation"
import { formatTenderLocation } from "@/lib/tenders/location"
import { isElapsedTenderTimestamp } from "@/lib/tenders/calendar"

// Each block of a tender page matches the shadcn Card: a hairline ring, the
// title on top and no divider, so spacing rather than borders separates parts.
const DETAIL_CARD =
  "flex min-w-0 flex-col gap-3 overflow-hidden rounded-xl bg-card py-4 text-card-foreground ring-1 ring-foreground/10 *:px-4"
const DETAIL_CARD_HEADER = "font-heading text-base font-medium leading-snug"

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
        <PageTrail
          listingRoot
          items={[
            { name: "Discover", path: "/" },
            { name: "Tender unavailable", path: `/tenders/${encodeURIComponent(ocid)}` },
          ]}
        />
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
  const closed = formatTenderStatus(tender) === "closed"
  const [related, buyerEntry] = await Promise.all([getRelatedTenders(tender), buyerForTender(tender.buyer_name)])
  // Link only to buyer pages that meet the page rule (the rest are noindex).
  const buyerCollection = buyerEntry?.indexable
    ? { name: buyerEntry.name, path: buyerPath(buyerEntry.slug) }
    : undefined
  const about = buildTenderAbout({
    buyer,
    subject: description === "Tender notice" ? null : description,
    province: getMeaningfulText(tender.province),
    closingAt: tender.closing_at,
    closed,
    compulsoryBriefing: tender.compulsory_briefing,
    briefingAt: tender.briefing_datetime,
    documentCount: documents.length,
  })
  const responseGuides = closed ? [] : responseGuideLinks(tender.industry)

  return (
    <div className="min-h-screen bg-background">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: stringifyJsonLd(jsonLd) }}
      />
      <header className="border-b">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-4 sm:py-6 md:px-6">
          <SeoBreadcrumbs
            listingRoot
            items={[
              { name: "Discover", path: "/" },
              ...(provinceCollection
                ? [{ name: provinceCollection.name, path: collectionPath(provinceCollection) }]
                : [{ name: "Browse tenders", path: "/tenders" }]),
              { name: tender.tender_no || "Tender notice", path: canonicalPath },
            ]}
            actions={
              <>
                <TenderBookmarkButton ocid={tender.ocid} secondary={closed} />
                <TenderCalendarAction
                  tender={{
                    ocid: tender.ocid,
                    tenderNumber: getMeaningfulText(tender.tender_no) || "Tender notice",
                    description,
                    buyer,
                    canonicalUrl,
                    closingAt: tender.closing_at,
                    briefingAt: hasBriefing ? tender.briefing_datetime : null,
                    briefingVenue: getMeaningfulText(tender.briefing_venue),
                    briefingCompulsory: tender.compulsory_briefing,
                  }}
                />
              </>
            }
          />

          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex min-w-0 max-w-4xl flex-col gap-2">
              <TenderReference tender={tender} />
              {/* Some notices put the whole brief in the title. Long ones are cut to a few
                  lines here; About this tender below carries the full text. */}
              <h1
                className={cn(
                  "break-words font-semibold leading-snug tracking-tight",
                  description.length > 160 ? "line-clamp-4 text-lg sm:text-xl" : "text-xl sm:text-2xl",
                )}
              >
                {description}
              </h1>
              {buyer ? (
                <p className="break-words text-sm leading-6 text-muted-foreground">{buyer}</p>
              ) : null}
            </div>
          </div>
          <TenderCriticalFacts tender={tender} />
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-7xl gap-4 px-4 py-5 md:px-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-10">
        <Button asChild size="sm" variant="outline" className="w-fit lg:hidden">
          <a href="#tender-documents">Go to Documents</a>
        </Button>

        <div className="flex min-w-0 flex-col gap-4 lg:col-start-1 lg:row-start-1">
          {about.length ? (
            <section aria-labelledby="about-heading" className={DETAIL_CARD}>
              <h2 id="about-heading" className={DETAIL_CARD_HEADER}>
                About this tender
              </h2>
              <p className="max-w-4xl break-words text-sm leading-6">{about.join(" ")}</p>
              {responseGuides.length ? (
                <p className="text-sm leading-6 text-muted-foreground">
                  Usually needed to respond:{" "}
                  {responseGuides.map((guide, index) => (
                    <span key={guide.href}>
                      {index > 0 ? (index === responseGuides.length - 1 ? " and " : ", ") : null}
                      <Link
                        className="underline underline-offset-4 hover:text-primary dark:hover:text-chart-1"
                        href={guide.href}
                      >
                        {guide.label}
                      </Link>
                    </span>
                  ))}
                  .
                </p>
              ) : null}
            </section>
          ) : null}
          <TenderOverview tender={tender} />
          {location ? (
            <>
              <section aria-labelledby="delivery-heading" className={DETAIL_CARD}>
                <h2 id="delivery-heading" className={DETAIL_CARD_HEADER}>
                  Delivery location
                </h2>
                <p className="break-words text-sm leading-6">{location}</p>
              </section>
            </>
          ) : null}
          {hasBriefing ? (
            <>
              <TenderBriefing tender={tender} />
            </>
          ) : null}
          {conditionItems.length > 0 ? (
            <>
              <TenderConditions items={conditionItems} />
            </>
          ) : null}
          {hasContact ? (
            <>
              <TenderContact tender={tender} />
            </>
          ) : null}
          <footer className="text-xs text-muted-foreground">
            <div className="flex min-w-0 flex-col gap-0.5">
              <p>Source: {sourceLabel}</p>
              {formatAvailableDate(tender.modified_at) ? (
                <p>Last updated {formatDate(tender.modified_at)}</p>
              ) : null}
            </div>
          </footer>
        </div>

        <aside
          id="tender-documents"
          tabIndex={-1}
          aria-label="Tender documents"
          className="min-w-0 scroll-mt-16 lg:sticky lg:top-16 lg:col-start-2 lg:row-start-1"
        >
          <TenderDocuments documents={documents} sourceUrl={originalTenderUrl} tender={tender} closed={closed} />
        </aside>
      </main>
      {related.length ? (
        <section
          aria-label="Related open tenders"
          className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-4 pb-6 md:px-6"
        >
          <h2 className="font-heading text-base font-medium">More from {buyerEntry?.name ?? tender.buyer_name}</h2>
          <TenderResultList>
          {related.map((item) => (
            <TenderListItem
              renderedAt={renderTime()}
              headingLevel="h3"
              key={item.ocid}
              detailUrl={item.detail_path || buildTenderPath(item.ocid)}
              title={item.bid_description || item.title_snippet || item.title}
              buyer={item.buyer_name}
              tenderNumber={item.tender_no}
              province={item.province}
              closingDate={item.closing_at}
            />
          ))}
          </TenderResultList>
          {buyerCollection ? (
            <p className="text-sm">
              <Link
                className="font-medium text-primary underline-offset-4 hover:underline dark:text-chart-1"
                href={buyerCollection.path}
              >
                All {buyerCollection.name} tenders
              </Link>
            </p>
          ) : null}
        </section>
      ) : buyerCollection ? (
        <p className="mx-auto w-full max-w-7xl px-4 pb-6 text-sm md:px-6">
          <Link
            className="font-medium text-primary underline-offset-4 hover:underline dark:text-chart-1"
            href={buyerCollection.path}
          >
            All {buyerCollection.name} tenders
          </Link>
        </p>
      ) : null}
      <PublicFooter />
    </div>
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
  const status = formatTenderStatus(tender)
  const hasKnownStatus = Boolean(
    formatAvailableDate(tender.closing_at) ||
      getMeaningfulText(tender.derived_status) ||
      getMeaningfulText(tender.status)
  )

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <Badge
        variant={
          status === "closing_today" ? "default" : status === "closed" ? "destructive" : "secondary"
        }
      >
        {hasKnownStatus ? statusLabel(status) : "Status not supplied"}
      </Badge>
      {reference ? (
        <p className="min-w-0 break-all font-mono text-xs text-muted-foreground">{reference}</p>
      ) : null}
    </div>
  )
}

function TenderCriticalFacts({ tender }: { tender: TenderDetail }) {
  const isClosed = formatTenderStatus(tender) === "closed"
  const closing = formatAvailableDate(tender.closing_at, true)
  const opening = formatAvailableDate(tender.opening_at)
  const published = formatAvailableDate(tender.published_at)
  const urgency = formatClosingUrgency(tender.closing_at)
  const isUrgent = !isClosed && (urgency.tone === "urgent" || urgency.tone === "soon")

  return (
    <section aria-label="Tender dates" className="flex flex-col gap-3">
      <dl className="grid grid-cols-2 items-start gap-x-6 gap-y-3 sm:grid-cols-3">
        <div className="col-span-2 flex min-w-0 flex-col gap-1 sm:col-span-1">
          <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <IconClock aria-hidden="true" className="size-3.5" />
            {isClosed ? "Closing date" : "Closing deadline"}
          </dt>
          <dd className="break-words text-sm font-semibold leading-6">
            {closing || "Not supplied"}
          </dd>
          {isUrgent ? <p className={cn("text-xs font-medium", urgency.className)}>{urgency.label}</p> : null}
        </div>
        {opening && opening !== published ? <DetailItem label="Opening date" value={opening} /> : null}
        {published ? <DetailItem label="Published" value={published} /> : null}
      </dl>
      {isClosed ? (
        <p className="text-sm text-muted-foreground">
          This tender has closed. Details and documents are available for reference.
        </p>
      ) : null}
    </section>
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
    <section aria-labelledby="overview-heading" className={DETAIL_CARD}>
      <h2 id="overview-heading" className={DETAIL_CARD_HEADER}>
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
          <h2 className="font-heading text-base font-medium">
            {ended ? "Compulsory briefing — ended" : "Compulsory briefing"}
          </h2>
        </AlertTitle>
        <AlertDescription>{content}</AlertDescription>
      </Alert>
    )
  }

  return (
    <section className={DETAIL_CARD}>
      <div className={cn(DETAIL_CARD_HEADER, "flex flex-wrap items-center gap-2")}>
        <h2 className="font-heading text-base font-medium">{ended ? "Briefing — ended" : "Briefing"}</h2>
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
    <section className={DETAIL_CARD}>
      <h2 className={DETAIL_CARD_HEADER}>Conditions</h2>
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
    <section className={DETAIL_CARD}>
      <h2 className={DETAIL_CARD_HEADER}>Contact</h2>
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
