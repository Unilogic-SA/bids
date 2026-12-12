import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { IconCheck } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { PublicFooter } from "@/components/public-footer"
import { SeoBreadcrumbs } from "@/components/seo-breadcrumbs"
import { ServiceFact } from "@/components/services/service-card"
import { ServiceRequestForm } from "@/components/services/service-request-form"
import { PageHeader, PAGE_CONTAINER } from "@/components/page-header"
import { cn } from "@/lib/utils"
import { findService, servicePath, servicePriceLabel, SERVICES } from "@/lib/services/catalogue"
import { absoluteUrl, pageMetadata, stringifyJsonLd, SITE_NAME } from "@/lib/seo"

type Props = { params: Promise<{ slug: string }> }

export function generateStaticParams() {
  return SERVICES.map(({ slug }) => ({ slug }))
}
export const dynamicParams = false

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const service = findService((await params).slug)
  if (!service) notFound()
  return pageMetadata(service.name, service.description, servicePath(service.slug))
}

const STEPS = ["Send a request", "We call you and check what you need", "We submit and email you the result"]

export default async function Page({ params }: Props) {
  const service = findService((await params).slug)
  if (!service) notFound()
  const path = servicePath(service.slug)
  const price = servicePriceLabel(service.price)
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: service.name,
    description: service.description,
    url: absoluteUrl(path),
    areaServed: { "@type": "Country", name: "South Africa" },
    provider: { "@type": "Organization", name: SITE_NAME, url: absoluteUrl("/") },
    ...(service.price === "quote"
      ? {}
      : {
          offers: {
            "@type": "Offer",
            price: service.price === "free" ? 0 : service.price,
            priceCurrency: "ZAR",
            url: absoluteUrl(path),
          },
        }),
  }

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: stringifyJsonLd(jsonLd) }} />
      <PageHeader
        trail={
          <SeoBreadcrumbs
            items={[
              { name: "Discover", path: "/" },
              { name: "Services", path: "/services" },
              { name: service.name, path },
            ]}
          />
        }
        title={service.name}
        description={service.description}
      >
        <div className="flex flex-col gap-3 pt-1 lg:hidden">
          <p className="text-sm">
            <span className="font-semibold tabular-nums">{price}</span>
            <span className="text-muted-foreground"> · {service.turnaround}</span>
          </p>
          {/* Jumps to the form below, whose submit is the page's one primary action. */}
          <Button asChild variant="outline" className="w-full sm:w-auto sm:self-start">
            <a href="#request">Request this service</a>
          </Button>
        </div>
      </PageHeader>
      <main className={cn(PAGE_CONTAINER, "grid gap-10 pt-8 pb-12 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-12")}>
        <article className="max-w-3xl space-y-10">
          <div className="grid gap-8 sm:grid-cols-2">
            <ServiceList title="What's included" items={service.included} />
            <ServiceList title="What you'll need" items={service.youNeed} />
          </div>

          <section aria-labelledby="how-it-works" className="space-y-3">
            <h2 id="how-it-works" className="font-heading text-base font-medium">
              How it works
            </h2>
            <ol className="list-decimal space-y-2 pl-5 text-sm leading-6 marker:font-semibold marker:text-muted-foreground">
              {STEPS.map((step) => (
                <li key={step} className="pl-1">
                  {step}
                </li>
              ))}
            </ol>
          </section>
        </article>
        <aside
          id="request"
          aria-labelledby="request-heading"
          className="scroll-mt-20 rounded-xl bg-card p-4 ring-1 ring-foreground/10 md:p-5 lg:sticky lg:top-20"
        >
          <dl className="mb-4 hidden gap-10 lg:flex">
            <ServiceFact label="Cost" value={price} large />
            <ServiceFact label="Time" value={service.turnaround} large />
          </dl>
          <h2 id="request-heading" className="font-heading text-base font-medium">
            Request {service.name}
          </h2>
          <p className="mt-1 mb-4 text-sm text-muted-foreground">
            No payment now. Leave your details and we&rsquo;ll call you to confirm what you need.
          </p>
          <ServiceRequestForm slug={service.slug} name={service.name} />
        </aside>
      </main>
      <PublicFooter />
    </>
  )
}

function ServiceList({ title, items }: { title: string; items: string[] }) {
  return (
    <section className="space-y-3">
      <h2 className="font-heading text-base font-medium">{title}</h2>
      <ul className="space-y-2 text-sm leading-6">
        {items.map((item) => (
          <li key={item} className="flex gap-2">
            <IconCheck aria-hidden="true" className="mt-1 size-4 shrink-0 text-muted-foreground" />
            {item}
          </li>
        ))}
      </ul>
    </section>
  )
}
