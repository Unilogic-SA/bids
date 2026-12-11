import { PageHeader, PAGE_CONTAINER } from "@/components/page-header"
import { cn } from "@/lib/utils"
import { PublicFooter } from "@/components/public-footer"
import { MyServiceRequests } from "@/components/services/my-service-requests"
import { ServiceCard } from "@/components/services/service-card"
import { servicePath, SERVICES } from "@/lib/services/catalogue"
import { absoluteUrl, breadcrumbJsonLd, pageMetadata, stringifyJsonLd, SITE_NAME } from "@/lib/seo"

const title = "Services"
const lead =
  "We handle the paperwork with CIPC, SARS, Treasury and the other departments. Request a service and we'll be in touch."
const description =
  "CSD registration, tax compliance PIN, B-BBEE affidavit, COID, CIDB and company registration for South African suppliers, with prices upfront."
export const metadata = pageMetadata("Tender compliance services", description, "/services")

export default function Page() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Tender compliance services",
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
      <main className={cn(PAGE_CONTAINER, "flex flex-col pt-6 pb-10 lg:pb-14")}>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: stringifyJsonLd(jsonLd) }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: stringifyJsonLd(
              breadcrumbJsonLd([
                { name: "Discover", path: "/" },
                { name: title, path: "/services" },
              ])
            ),
          }}
        />
        <MyServiceRequests />
        <ul aria-label="Services" className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {SERVICES.map((service) => (
            <li key={service.slug}>
              <ServiceCard service={service} />
            </li>
          ))}
        </ul>
      </main>
      <PublicFooter />
    </>
  )
}
