import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { GuideEditor } from "@/components/admin/guide-editor"
import { SiteHeader } from "@/components/site-header"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { requireAdminSession } from "@/lib/admin/auth"
import { guideForEdit, loadGuideDrafts } from "@/lib/content/guide-drafts"
import { formFromGuide } from "@/lib/content/guide-form"
import { draftImageUrls } from "@/lib/content/image-drafts"
import { isPublishingConfigured } from "@/lib/content/publish"
import { guidePath } from "@/lib/tenders/guides"
import { createServiceRoleClient } from "@/lib/supabase/server"

import { guideOptions, NOINDEX, SERVICE_OPTIONS } from "../shared"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Edit guide", robots: NOINDEX }

type Props = { params: Promise<{ slug: string }> }

export default async function EditGuidePage({ params }: Props) {
  const { slug } = await params
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) notFound()
  await requireAdminSession(`/admin/content/guides/${slug}`)
  const service = createServiceRoleClient()
  const { drafts, failed } = await loadGuideDrafts(service)
  const state = guideForEdit(slug, drafts)
  if (!state) notFound()
  const previews = await draftImageUrls(service, state.guide.sections.flatMap((section) => (section.image ? [section.image.src] : [])))
  const removing = state.draft !== null && state.draft.value.guide === null

  return (
    <>
      <SiteHeader title="Edit guide" />
      <div className="flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-6 lg:px-6">
        <div className="flex flex-col gap-1">
          <h2 className="text-2xl font-semibold tracking-tight">{state.guide.title}</h2>
          <p className="text-sm text-muted-foreground">
            {state.isLive ? (
              <Link href={guidePath(slug)} target="_blank" rel="noopener" className="text-primary underline-offset-4 hover:underline">
                Open the live page
              </Link>
            ) : (
              "Not published yet."
            )}
          </p>
        </div>
        {failed ? (
          <Alert variant="destructive">
            <AlertDescription>Saved drafts couldn&apos;t be loaded. Refresh the page before you edit.</AlertDescription>
          </Alert>
        ) : null}
        {removing ? (
          <Alert>
            <AlertDescription>This guide comes off the site with the next publish. Discard that change below to keep it.</AlertDescription>
          </Alert>
        ) : null}
        {failed ? null : (
          <GuideEditor
            key={state.draft?.updatedAt ?? "live"}
            originalSlug={slug}
            initial={formFromGuide(state.guide)}
            isLive={state.isLive}
            hasDraft={state.draft !== null}
            publishing={state.draft?.publishing ?? false}
            canPublish={isPublishingConfigured()}
            guides={guideOptions(drafts)}
            services={SERVICE_OPTIONS}
          imagePreviews={previews}
          />
        )}
      </div>
    </>
  )
}
