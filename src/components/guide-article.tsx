import Link from "next/link";

import { BrandMark } from "@/components/brand-logo";
import { GuideCard, GuideMeta } from "@/components/guide-card";
import { GuideShareBar } from "@/components/guide-share-bar";
import { SeoBreadcrumbs } from "@/components/seo-breadcrumbs";
import { PageHeader, PAGE_CONTAINER } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { findService, servicePath } from "@/lib/services/catalogue";
import { cn } from "@/lib/utils";
import { SITE_NAME } from "@/lib/seo";
import { formatGuideDate, guidePath, type Guide } from "@/lib/tenders/guides";

/**
 * A guide's header and body as the public page shows them. Admin's preview
 * renders the same component from a draft, without the share bar.
 */
export function GuideArticle({
  guide,
  related,
  url,
  preview = false,
  imageSrc = (src) => src,
}: {
  guide: Guide;
  related: Guide[];
  url: string;
  preview?: boolean;
  /** Where to load a section image from; the preview shows unpublished uploads from their bytes. */
  imageSrc?: (src: string) => string;
}) {
  const path = guidePath(guide.slug);
  // Every guide ends with one blue next step: its matching service, or tenders.
  const service = findService(guide.serviceSlug);
  const next = service
    ? { href: servicePath(service.slug), label: `Request ${service.name}` }
    : { href: "/tenders", label: "Browse tenders" };
  return (
    <>
      <PageHeader
        trail={
          <SeoBreadcrumbs
            items={[
              { name: "Discover", path: "/" },
              { name: "Guides", path: "/guides" },
              { name: guide.title, path },
            ]}
          />
        }
        title={guide.title}
        description={guide.answer ?? guide.description}
      >
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 pt-2">
          <div className="flex items-center gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full border bg-background">
              <BrandMark className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium">{SITE_NAME}</p>
              <GuideMeta guide={guide} />
            </div>
          </div>
          {preview ? null : <GuideShareBar title={guide.title} url={url} />}
        </div>
      </PageHeader>
      <main className={cn(PAGE_CONTAINER, "pt-8 pb-12")}>
        <article className="max-w-2xl">
          <div className="space-y-8 text-base leading-7">
            {guide.sections.map((section, index) => (
              <section key={index} className="space-y-3">
                <h2 className="text-xl font-semibold tracking-tight">
                  {section.title}
                </h2>
                {section.image ? (
                  // A plain img with its own size, so nothing shifts as it loads.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={imageSrc(section.image.src)}
                    alt={section.image.alt}
                    width={section.image.width}
                    height={section.image.height}
                    loading="lazy"
                    decoding="async"
                    className="h-auto w-full rounded-lg border"
                  />
                ) : null}
                {section.paragraphs?.map((paragraph, index) => (
                  <p key={index}>{paragraph}</p>
                ))}
                {section.steps ? (
                  <ul className="list-disc space-y-2 pl-5 marker:text-muted-foreground">
                    {section.steps.map((step, index) => (
                      <li key={index} className="pl-1">
                        {step}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>
            ))}
            {guide.sources?.length ? (
              <section aria-labelledby="sources-heading" className="space-y-3">
                <h2
                  id="sources-heading"
                  className="text-xl font-semibold tracking-tight"
                >
                  Official sources
                </h2>
                <ul className="list-disc space-y-2 pl-5 marker:text-muted-foreground [&_a]:underline [&_a]:underline-offset-4">
                  {guide.sources.map((source) => (
                    <li key={source.url} className="pl-1">
                      <a
                        href={source.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {source.title}
                      </a>
                    </li>
                  ))}
                </ul>
                {guide.checked ? (
                  <p className="text-sm text-muted-foreground">
                    Checked on {formatGuideDate(guide.checked)}.
                  </p>
                ) : null}
              </section>
            ) : null}
          </div>

          <footer className="mt-10 space-y-3 text-sm leading-6 text-muted-foreground [&_a]:font-medium [&_a]:text-foreground [&_a]:underline [&_a]:underline-offset-4">
            <Separator className="mb-6" />
            <p>
              General preparation guidance from OpenBids. The official tender
              pack sets the requirements of each notice: find the original
              opportunity and documents on the{" "}
              <a
                href="https://www.etenders.gov.za/"
                target="_blank"
                rel="noopener noreferrer"
              >
                National Treasury eTenders portal
              </a>
              , and{" "}
              <Link href="/about">
                read how OpenBids uses official source information
              </Link>
              .
            </p>
          </footer>
          <Button asChild className="mt-8">
            <Link href={next.href}>{next.label}</Link>
          </Button>
        </article>

        <div className="max-w-2xl">
          {related.length ? (
            <nav aria-labelledby="related-guides" className="mt-12">
              <h2 id="related-guides" className="text-sm font-semibold">
                Related guides
              </h2>
              <ul className="mt-4 space-y-5">
                {related.map((item) => (
                  <li key={item.slug}>
                    <GuideCard guide={item} headingLevel="h3" compact />
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
        </div>
      </main>
    </>
  );
}
