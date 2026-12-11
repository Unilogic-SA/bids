import { PublicFooter } from "@/components/public-footer"
import { MyServiceRequests } from "@/components/services/my-service-requests"
import { ServiceCard } from "@/components/services/service-card"
import { ServiceGroupTabs } from "@/components/services/service-group-tabs"
import { SERVICE_GROUPS, servicePath, servicesInGroup, SERVICES } from "@/lib/services/catalogue"
import { absoluteUrl, breadcrumbJsonLd, pageMetadata, stringifyJsonLd, SITE_NAME } from "@/lib/seo"

const title = "Services"
const lead =
  "We handle the paperwork with CIPC, SARS, Treasury and the other departments. Request a service and we'll be in touch."
const description =
  "CSD registration, tax compliance PIN, B-BBEE affidavit, COID, CIDB and company registration for South African suppliers, with prices upfront."
export const metadata = pageMetadata("Tender compliance services", description, "/services")

const groups = SERVICE_GROUPS.map(({ id, name, description }) => ({ id, name, description, services: servicesInGroup(id) }))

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
      <main className="mx-auto flex w-full max-w-6xl flex-col px-4 pt-8 pb-10 md:px-6 md:pt-12 lg:pb-14">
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
        <header className="mx-auto max-w-xl space-y-2 pb-6 text-center">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{title}</h1>
          <p className="text-sm leading-6 text-muted-foreground md:text-base md:leading-7">{lead}</p>
        </header>
        <MyServiceRequests />
        <ServiceGroupTabs groups={groups.map(({ id, name }) => ({ id, name }))} />
        <div className="flex flex-col gap-12 pt-8">
          {groups.map((group) => (
            <section
              key={group.id}
              id={group.id}
              aria-labelledby={`${group.id}-heading`}
              className="scroll-mt-28 space-y-4"
            >
              <div className="space-y-1">
                <h2 id={`${group.id}-heading`} className="text-lg font-semibold tracking-tight">
                  {group.name}
                </h2>
                <p className="text-sm text-muted-foreground">{group.description}</p>
              </div>
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {group.services.map((service) => (
                  <li key={service.slug}>
                    <ServiceCard service={service} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </main>
      <PublicFooter />
    </>
  )
}
