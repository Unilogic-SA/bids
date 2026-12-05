import type { ComponentProps } from "react"

import { PageTrail } from "@/components/navigation/page-trail"
import { breadcrumbJsonLd, stringifyJsonLd } from "@/lib/seo"

/** `PageTrail` plus schema.org BreadcrumbList markup, for public indexable pages. */
export function SeoBreadcrumbs(props: ComponentProps<typeof PageTrail>) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: stringifyJsonLd(breadcrumbJsonLd(props.items)) }}
      />
      <PageTrail {...props} />
    </>
  )
}
