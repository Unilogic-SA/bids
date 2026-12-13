import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { IconExternalLink } from "@tabler/icons-react"

import { GuideEditor } from "@/components/admin/guide-editor"
import { AdminPage, AdminProblem } from "@/components/admin/parts"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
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
    <AdminPage
      title={state.guide.title}
      trail={[
        { name: "Guides", path: "/admin/content/guides" },
        { name: state.guide.title, path: `/admin/content/guides/${slug}` },
      ]}
      description={state.isLive ? undefined : "Not published yet."}
      actions={
        state.isLive ? (
          <Button asChild variant="outline">
            <Link href={guidePath(slug)} target="_blank" rel="noopener">
              Open on the site
              <IconExternalLink data-icon="inline-end" />
            </Link>
          </Button>
        ) : null
      }
      className="flex-1"
    >
      {failed ? <AdminProblem>Saved drafts couldn&apos;t be loaded. Refresh the page before you edit.</AdminProblem> : null}
      {removing ? (
        <Alert>
          <AlertDescription>This guide comes off the site with the next publish. Discard the saved change below to keep it.</AlertDescription>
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
    </AdminPage>
  )
}
