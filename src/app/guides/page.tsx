import { GuideCard } from "@/components/guide-card";
import { PageHeader, PAGE_CONTAINER, PAGE_MAIN } from "@/components/page-header";
import { cn } from "@/lib/utils";
import { PublicFooter } from "@/components/public-footer";
import { GUIDES } from "@/lib/content/guides";
import { guidePath } from "@/lib/tenders/guides";
import {
  absoluteUrl,
  breadcrumbJsonLd,
  pageMetadata,
  stringifyJsonLd,
  SITE_NAME,
} from "@/lib/seo";
import { copy } from "@/lib/content/copy";

const title = "Tender preparation guides";
const description = copy("guides.intro");
export const metadata = pageMetadata(title, description, "/guides");

// The checklist is the guide most visitors need first, so it leads the list.
const LEAD_GUIDE = "tender-response-checklist";

export default function Page() {
  const guides = [
    ...GUIDES.filter((guide) => guide.slug === LEAD_GUIDE),
    ...GUIDES.filter((guide) => guide.slug !== LEAD_GUIDE),
  ];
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
  };
  return (
    <>
      <PageHeader title={title} description={description} />
      <main
        className={cn(
          PAGE_CONTAINER,
          PAGE_MAIN,
          "flex flex-col gap-8",
        )}
      >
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
                { name: "Discover tenders", path: "/" },
                { name: "Guides", path: "/guides" },
              ]),
            ),
          }}
        />
        <ul className="grid max-w-4xl divide-y overflow-hidden rounded-xl bg-card ring-1 ring-border">
          {guides.map((guide) => (
            <li key={guide.slug}>
              <GuideCard guide={guide} />
            </li>
          ))}
        </ul>
      </main>
      <PublicFooter />
    </>
  );
}
