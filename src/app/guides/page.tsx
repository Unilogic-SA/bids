import { GuideCard } from "@/components/guide-card"
import { PublicFooter } from "@/components/public-footer"
import { GUIDES, guidePath } from "@/lib/tenders/guides"
import { absoluteUrl, breadcrumbJsonLd, pageMetadata, stringifyJsonLd, SITE_NAME } from "@/lib/seo"

const title = "Tender preparation guides"
const description =
  "Practical guides to reading public procurement notices, preparing a response and keeping track of deadlines."
export const metadata = pageMetadata(title, description, "/guides")

// The checklist is the guide most visitors need first, so it leads the list.
const LEAD_GUIDE = "tender-response-checklist"

export default function Page() {
  const guides = [
    ...GUIDES.filter((guide) => guide.slug === LEAD_GUIDE),
    ...GUIDES.filter((guide) => guide.slug !== LEAD_GUIDE),
  ]
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: title,
    description,
    url: absoluteUrl("/guides"),
    isPartOf: { "@type": "WebSite", name: SITE_NAME, url: absoluteUrl("/") },
    mainEntity: {
      "@type": "ItemList",
      itemListElement: guides.map((guide, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: absoluteUrl(guidePath(guide.slug)),
        name: guide.title,
      })),
    },
  }
  return (
    <>
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-5 md:px-6 lg:pb-14">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: stringifyJsonLd(jsonLd) }}
        />
        {/* Guides is a main section, so the navigation marks it; no visible trail. */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: stringifyJsonLd(
              breadcrumbJsonLd([
                { name: "Discover", path: "/" },
                { name: "Guides", path: "/guides" },
              ])
            ),
          }}
        />
        <header className="max-w-2xl space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{title}</h1>
          <p className="text-sm leading-6 text-muted-foreground md:text-base md:leading-7">
            {description}
          </p>
        </header>
        <ul className="grid gap-10 lg:grid-cols-2 lg:gap-x-10 lg:gap-y-14">
          {guides.map((guide) => (
            <li key={guide.slug}>
              <GuideCard guide={guide} />
            </li>
          ))}
        </ul>
      </main>
      <PublicFooter />
    </>
  )
}
