import type { Metadata } from "next"

import { GuideEditor } from "@/components/admin/guide-editor"
import { AdminPage } from "@/components/admin/parts"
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
    <AdminPage
      title="New guide"
      trail={[
        { name: "Guides", path: "/admin/content/guides" },
        { name: "New guide", path: "/admin/content/guides/new" },
      ]}
      className="flex-1"
    >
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
    </AdminPage>
  )
}
