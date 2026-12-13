import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { GuideArticle } from "@/components/guide-article"
import { PAGE_CONTAINER } from "@/components/page-header"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { requireAdminSession } from "@/lib/admin/auth"
import { guideForEdit, loadGuideDrafts } from "@/lib/content/guide-drafts"
import { GUIDES } from "@/lib/content/guides"
import { draftImageUrls } from "@/lib/content/image-drafts"
import { absoluteUrl } from "@/lib/seo"
import { guidePath } from "@/lib/tenders/guides"
import { createServiceRoleClient } from "@/lib/supabase/server"
import { cn } from "@/lib/utils"

import { NOINDEX } from "../../shared"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Guide preview", robots: NOINDEX }

type Props = { params: Promise<{ slug: string }> }

/** The saved draft rendered with the public guide component, before it goes anywhere. */
export default async function GuidePreviewPage({ params }: Props) {
  const { slug } = await params
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) notFound()
  await requireAdminSession(`/admin/content/guides/${slug}/preview`)
  const service = createServiceRoleClient()
  const { drafts } = await loadGuideDrafts(service)
  const state = guideForEdit(slug, drafts)
  if (!state) notFound()
  const guide = state.guide
  const previews = await draftImageUrls(service, guide.sections.flatMap((section) => (section.image ? [section.image.src] : [])))
  const related = guide.related.flatMap((item) => drafts.get(item)?.value.guide ?? GUIDES.find((live) => live.slug === item) ?? [])

  return (
    <div className="flex flex-1 flex-col">
      <div className={cn(PAGE_CONTAINER, "pt-4")}>
        <Alert>
          <AlertDescription>
            Preview of the saved {state.draft ? "draft" : "live guide"}. The date and links show as they will once published.{" "}
            <Link href={`/admin/content/guides/${slug}`} className="text-primary underline-offset-4 hover:underline">
              Back to the editor
            </Link>
          </AlertDescription>
        </Alert>
      </div>
      <GuideArticle guide={guide} related={related} url={absoluteUrl(guidePath(slug))} preview imageSrc={(src) => previews[src] ?? src} />
    </div>
  )
}
