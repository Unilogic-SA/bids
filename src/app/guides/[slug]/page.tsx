import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { GuideArticle } from "@/components/guide-article";
import { PublicFooter } from "@/components/public-footer";
import { findGuide, GUIDES } from "@/lib/content/guides";
import { guidePath, guideReadingMinutes } from "@/lib/tenders/guides";
import {
  absoluteUrl,
  pageMetadata,
  stringifyJsonLd,
  SITE_NAME,
} from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return GUIDES.map(({ slug }) => ({ slug }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const guide = findGuide((await params).slug);
  if (!guide) notFound();
  const base = pageMetadata(
    guide.title,
    guide.description,
    guidePath(guide.slug),
  );
  return {
    ...base,
    authors: [{ name: SITE_NAME, url: absoluteUrl("/about") }],
    openGraph: {
      ...base.openGraph,
      type: "article",
      publishedTime: guide.published,
      modifiedTime: guide.updated,
      authors: [absoluteUrl("/about")],
      section: "Guides",
    },
  };
}

export default async function Page({ params }: Props) {
  const guide = findGuide((await params).slug);
  if (!guide) notFound();
  const url = absoluteUrl(guidePath(guide.slug));
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: guide.title,
    description: guide.description,
    image: absoluteUrl("/opengraph-image.png"),
    datePublished: guide.published,
    dateModified: guide.updated,
    timeRequired: `PT${guideReadingMinutes(guide)}M`,
    inLanguage: "en-ZA",
    mainEntityOfPage: url,
    author: {
      "@type": "Organization",
      name: SITE_NAME,
      url: absoluteUrl("/about"),
    },
    publisher: { "@id": `${absoluteUrl("/")}#organization` },
  };
  const related = guide.related.flatMap((slug) => findGuide(slug) ?? []);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: stringifyJsonLd(jsonLd) }}
      />
      <GuideArticle guide={guide} related={related} url={url} />
      <PublicFooter />
    </>
  );
}
