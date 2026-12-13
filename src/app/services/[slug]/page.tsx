import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { IconCheck } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { PublicFooter } from "@/components/public-footer"
import { SeoBreadcrumbs } from "@/components/seo-breadcrumbs"
import { ServiceRequestForm } from "@/components/services/service-request-form"
import { PageHeader, PAGE_CONTAINER } from "@/components/page-header"
import { cn } from "@/lib/utils"
import { findService, servicePath, SERVICES } from "@/lib/services/catalogue"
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

export default async function Page({ params }: Props) {
  const service = findService((await params).slug)
  if (!service) notFound()
  const path = servicePath(service.slug)
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: service.name,
    description: service.description,
    url: absoluteUrl(path),
    areaServed: { "@type": "Country", name: "South Africa" },
    provider: { "@type": "Organization", name: SITE_NAME, url: absoluteUrl("/") },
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
        {/* Jumps to the form below, whose submit is the page's one primary action. */}
        <Button asChild variant="outline" className="mt-2 w-full sm:w-auto sm:self-start lg:hidden">
          <a href="#request">{service.action}</a>
        </Button>
      </PageHeader>
      <main className={cn(PAGE_CONTAINER, "grid gap-10 pt-6 pb-12 lg:grid-cols-[minmax(0,1fr)_26rem] lg:items-start lg:gap-12")}>
        <article className="flex max-w-3xl flex-col gap-10">
          <section aria-labelledby="how-it-works" className="flex flex-col gap-4">
            <h2 id="how-it-works" className="text-base font-semibold tracking-tight">
              How it works
            </h2>
            <ol className="flex flex-col">
              {service.steps.map((step, index) => (
                <li key={step} className="relative flex gap-3 pb-5 text-sm leading-6 last:pb-0">
                  {index < service.steps.length - 1 ? <span aria-hidden="true" className="absolute top-7 bottom-1 left-3 w-px bg-border" /> : null}
                  <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary tabular-nums">
                    {index + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
          </section>
          <div className="grid gap-8 sm:grid-cols-2">
            <ServiceList title="What you get" items={service.included} />
            <ServiceList title="What helps us" items={service.youNeed} />
          </div>
        </article>
        <section id="request" aria-labelledby="request-heading" className="scroll-mt-20 rounded-xl bg-card p-4 ring-1 ring-foreground/10 md:p-5">
          <h2 id="request-heading" className="text-base font-semibold tracking-tight">
            {service.action}
          </h2>
          <p className="mt-1 mb-5 text-sm leading-6 text-muted-foreground">A few questions so we can quote properly. Nothing to pay now.</p>
          <ServiceRequestForm service={{ slug: service.slug, name: service.name, action: service.action }} />
        </section>
      </main>
      <PublicFooter />
    </>
  )
}

function ServiceList({ title, items }: { title: string; items: string[] }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-base font-semibold tracking-tight">{title}</h2>
      <ul className="flex flex-col gap-2 text-sm leading-6">
        {items.map((item) => (
          <li key={item} className="flex gap-2">
            <IconCheck aria-hidden="true" className="mt-1 size-4 shrink-0 text-primary" />
            {item}
          </li>
        ))}
      </ul>
    </section>
  )
}
