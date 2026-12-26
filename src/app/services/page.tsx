import { PageHeader, PAGE_CONTAINER, PAGE_MAIN } from "@/components/page-header"
import { cn } from "@/lib/utils"
import { PublicFooter } from "@/components/public-footer"
import { MyServiceRequests } from "@/components/service-space/my-requests"
import { ServiceCard } from "@/components/services/service-card"
import { servicePath, SERVICES } from "@/lib/services/catalogue"
import { absoluteUrl, breadcrumbJsonLd, pageMetadata, stringifyJsonLd, SITE_NAME } from "@/lib/seo"
import { copy } from "@/lib/content/copy"

const title = "Services"
const lead = copy("services.intro")
const description =
  "Get your tender response drafted with you, ready to sign and submit. For South African suppliers, quoted before any work starts."
export const metadata = pageMetadata(title, description, "/services")

const PROMISES = [
  { title: "A quote before any work", text: "Asking is free. You see the price and decide." },
  { title: "One place for everything", text: "Messages, documents and quotes stay together in your account." },
  { title: "One person on your side", text: "The same person looks after your request from start to finish." },
]

export default function Page() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: title,
    description,
    url: absoluteUrl("/services"),
    isPartOf: { "@type": "WebSite", name: SITE_NAME, url: absoluteUrl("/") },
    mainEntity: {
      "@type": "ItemList",
      itemListElement: SERVICES.map((service, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: absoluteUrl(servicePath(service.slug)),
        name: service.name,
      })),
    },
  }
  return (
    <>
      <PageHeader title={title} description={lead} />
      <main className={cn(PAGE_CONTAINER, "flex flex-col gap-10", PAGE_MAIN)}>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: stringifyJsonLd(jsonLd) }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: stringifyJsonLd(
              breadcrumbJsonLd([
                { name: "Discover tenders", path: "/" },
                { name: title, path: "/services" },
              ])
            ),
          }}
        />
        <MyServiceRequests />
        <ul aria-label="Services" className="grid max-w-2xl grid-cols-1 gap-4">
          {SERVICES.map((service) => (
            <li key={service.slug}>
              <ServiceCard service={service} heading="h2" />
            </li>
          ))}
        </ul>
        <section aria-labelledby="how-we-work" className="flex flex-col gap-4">
          <h2 id="how-we-work" className="section-heading">
            How we work
          </h2>
          <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-3">
            {PROMISES.map((item) => (
              <div key={item.title} className="flex flex-col gap-1 text-sm leading-6">
                <dt className="font-medium">{item.title}</dt>
                <dd className="text-muted-foreground">{item.text}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
      <PublicFooter />
    </>
  )
}
