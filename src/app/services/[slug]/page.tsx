import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { IconCheck } from "@tabler/icons-react"

import { PublicFooter } from "@/components/public-footer"
import { SeoBreadcrumbs } from "@/components/seo-breadcrumbs"
import { ServiceFact } from "@/components/services/service-card"
import { ServiceIcon } from "@/components/services/service-icon"
import { ServiceRequestForm } from "@/components/services/service-request-form"
import { Separator } from "@/components/ui/separator"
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
      <main className="mx-auto w-full max-w-2xl px-4 pt-5 pb-12 md:px-6">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: stringifyJsonLd(jsonLd) }} />
        <SeoBreadcrumbs
          items={[
            { name: "Discover", path: "/" },
            { name: "Services", path: "/services" },
            { name: service.name, path },
          ]}
        />

        <article className="mt-8">
          <header className="space-y-4">
            <span className="flex size-10 items-center justify-center rounded-lg border bg-muted/50 text-muted-foreground">
              <ServiceIcon name={service.icon} className="size-5" />
            </span>
            <h1 className="text-2xl font-semibold tracking-tight text-balance md:text-3xl">{service.name}</h1>
            <p className="text-base leading-7 text-muted-foreground">{service.description}</p>
            <div className="space-y-2 pt-2">
              <dl className="flex gap-10">
                <ServiceFact label="Cost" value={price} large />
                <ServiceFact label="Time" value={service.turnaround} large />
              </dl>
              <p className="text-sm text-muted-foreground">No payment now. We confirm what you need first.</p>
            </div>
          </header>

          <Separator className="my-8" />

          <div className="grid gap-8 sm:grid-cols-2">
            <ServiceList title="What's included" items={service.included} />
            <ServiceList title="What you'll need" items={service.youNeed} />
          </div>

          <section aria-labelledby="how-it-works" className="mt-10 space-y-4">
            <h2 id="how-it-works" className="text-base font-semibold">
              How it works
            </h2>
            <ol className="grid gap-3 sm:grid-cols-3">
              {STEPS.map((step, index) => (
                <li key={step} className="flex gap-3 rounded-xl border p-3 text-sm leading-6">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold tabular-nums">
                    {index + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
          </section>
          <section id="request" aria-labelledby="request-heading" className="mt-8 scroll-mt-28 rounded-xl border bg-card p-4 sm:p-6">
            <h2 id="request-heading" className="text-base font-semibold">
              Request {service.name}
            </h2>
            <p className="mt-1 mb-4 text-sm text-muted-foreground">
              Leave your details and we&rsquo;ll call you to confirm what you need.
            </p>
            <ServiceRequestForm slug={service.slug} name={service.name} />
          </section>
        </article>
      </main>
      <PublicFooter />
    </>
  )
}

function ServiceList({ title, items }: { title: string; items: string[] }) {
  return (
    <section className="space-y-3">
      <h2 className="text-base font-semibold">{title}</h2>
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
