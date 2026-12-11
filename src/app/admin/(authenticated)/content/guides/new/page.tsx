import type { Metadata } from "next"

import { GuideEditor } from "@/components/admin/guide-editor"
import { SiteHeader } from "@/components/site-header"
import { requireAdminSession } from "@/lib/admin/auth"
import { loadGuideDrafts } from "@/lib/content/guide-drafts"
import { EMPTY_GUIDE_FORM } from "@/lib/content/guide-form"
import { isPublishingConfigured } from "@/lib/content/publish"
import { createServiceRoleClient } from "@/lib/supabase/server"

import { guideOptions, NOINDEX, SERVICE_OPTIONS } from "../shared"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "New guide", robots: NOINDEX }

export default async function NewGuidePage() {
  await requireAdminSession("/admin/content/guides/new")
  const { drafts } = await loadGuideDrafts(createServiceRoleClient())
  return (
    <>
      <SiteHeader title="New guide" />
      <div className="flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-6 lg:px-6">
        <h2 className="text-2xl font-semibold tracking-tight">New guide</h2>
        <GuideEditor
          originalSlug={null}
          initial={EMPTY_GUIDE_FORM}
          isLive={false}
          hasDraft={false}
          publishing={false}
          canPublish={isPublishingConfigured()}
          guides={guideOptions(drafts)}
          services={SERVICE_OPTIONS}
          imagePreviews={{}}
        />
      </div>
    </>
  )
}
