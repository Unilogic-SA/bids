import { SeoBreadcrumbs } from "@/components/seo-breadcrumbs"
import { PublicFooter } from "@/components/public-footer"
import { TenderListItem, TenderResultList } from "@/components/tender-list-item"
import { PROVINCE_COLLECTIONS, collectionPath } from "@/lib/tenders/directory"
import { buildTenderPath } from "@/lib/tenders/format"
import { getPublicTenderDetail } from "@/lib/tenders/public-detail"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { cache, type ReactNode } from "react"
import { IconAlertTriangle, IconArrowLeft, IconClock, IconDatabaseOff } from "@tabler/icons-react"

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
import { TenderListingBackLink } from "@/components/tender-listing-return-link"
import { getRelatedTenders } from "@/lib/tenders/query"
import type { TenderDetail, TenderDocument } from "@/lib/tenders/types"
import { formatClosingUrgency, normalizeTenderTitle } from "@/lib/tenders/presentation"
import { formatTenderLocation } from "@/lib/tenders/location"
import { isElapsedTenderTimestamp } from "@/lib/tenders/calendar"
import { differenceInSastCalendarDays } from "@/lib/sast-date"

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

  return (
    <div className="min-h-screen bg-background">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: stringifyJsonLd(jsonLd) }}
      />
      <header className="border-b bg-background">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-4 sm:py-6 md:px-6">
          <SeoBreadcrumbs
            items={[
              { name: "Discover", path: "/" },
              ...(provinceCollection
                ? [{ name: provinceCollection.name, path: collectionPath(provinceCollection) }]
                : [{ name: "Browse tenders", path: "/tenders" }]),
              { name: tender.tender_no || "Tender notice", path: canonicalPath },
            ]}
          />
          <div className="flex items-center justify-between gap-2">
            <Button asChild className="h-8 w-fit px-1 sm:h-7" size="sm" variant="ghost">
              <TenderListingBackLink>
                <IconArrowLeft data-icon="inline-start" />
                Tenders
              </TenderListingBackLink>
            </Button>
            <div className="flex shrink-0 items-center gap-1.5">
              <TenderBookmarkButton ocid={tender.ocid} />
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
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex min-w-0 max-w-4xl flex-col gap-2">
              <TenderReference tender={tender} />
              <h1 className="break-words text-xl font-semibold leading-snug tracking-tight sm:text-2xl">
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

      <main className="mx-auto grid w-full max-w-6xl gap-4 px-4 py-5 md:px-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-10">
        <Button asChild size="sm" variant="outline" className="w-fit lg:hidden">
          <a href="#tender-documents">Go to Documents</a>
        </Button>

        <div className="flex min-w-0 flex-col gap-5 lg:col-start-1 lg:row-start-1">
          <TenderOverview tender={tender} />
          {location ? (
            <>
              <section aria-labelledby="delivery-heading" className="flex min-w-0 flex-col gap-2">
                <h2 id="delivery-heading" className="text-base font-semibold">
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
          <TenderDocuments documents={documents} sourceUrl={originalTenderUrl} tender={tender} />
        </aside>
      </main>
      {related.length ? (
        <section
          aria-label="Related open tenders"
          className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 pb-6 md:px-6"
        >
          <h2 className="text-base font-semibold">More open tenders from {tender.buyer_name}</h2>
          <TenderResultList>
          {related.map((item) => (
            <TenderListItem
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
        </section>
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
  const countdown = isClosed || !closing ? null : formatClosingCountdown(tender.closing_at)

  return (
    <section aria-label="Tender dates" className="flex flex-col gap-3">
      <dl className="flex flex-col gap-x-10 gap-y-3 sm:flex-row sm:flex-wrap sm:items-end">
        <div className="flex min-w-0 flex-col gap-1">
          <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <IconClock aria-hidden="true" className="size-3.5" />
            {isClosed ? "Closing date" : "Closing deadline"}
          </dt>
          <dd className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="break-words text-lg font-semibold leading-tight tracking-tight tabular-nums sm:text-xl">
              {closing || "Not supplied"}
            </span>
            {countdown ? (
              <span className={cn("text-sm font-medium tabular-nums", countdown.className)}>
                {countdown.label}
              </span>
            ) : null}
          </dd>
        </div>
        {opening || published ? (
          <div className="flex gap-x-8 gap-y-3">
            {opening ? <DetailItem label="Opening date" value={opening} /> : null}
            {published ? <DetailItem label="Published" value={published} /> : null}
          </div>
        ) : null}
      </dl>
      {isClosed ? (
        <p className="text-sm text-muted-foreground">
          This tender has closed. Details and documents are available for reference.
        </p>
      ) : null}
    </section>
  )
}

// The countdown sits beside the closing date. Urgent and soon deadlines keep
// their shared tone; later ones say how many days remain, quietly, instead of
// repeating the date.
function formatClosingCountdown(value?: string | null) {
  const urgency = formatClosingUrgency(value)
  if (urgency.tone === "urgent" || urgency.tone === "soon") return urgency
  if (urgency.tone !== "open" || !value) return null

  const days = differenceInSastCalendarDays(value, Date.now())
  if (days === null || days < 1) return null
  return { className: "text-muted-foreground", label: `${days} days left` }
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
