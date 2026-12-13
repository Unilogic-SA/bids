import type { Metadata } from "next"
import { IconPhoto } from "@tabler/icons-react"

import { ImageGrid } from "@/components/admin/image-grid"
import { AdminEmpty, AdminPage, AdminProblem } from "@/components/admin/parts"
import { requireAdminSession } from "@/lib/admin/auth"
import { imageRows, loadImageDrafts } from "@/lib/content/image-drafts"
import { createServiceRoleClient } from "@/lib/supabase/server"

import { NOINDEX } from "../guides/shared"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Images", robots: NOINDEX }

export default async function AdminImagesPage() {
  await requireAdminSession("/admin/content/images")
  const { drafts, failed } = await loadImageDrafts(createServiceRoleClient(), true)
  const rows = imageRows(drafts)

  return (
    <AdminPage title="Images" description="Images used in guides. Add them while editing a guide. One that a guide uses can't be deleted.">
      {failed ? <AdminProblem>Uploads that aren&apos;t published yet couldn&apos;t be loaded.</AdminProblem> : null}
      {rows.length === 0 ? (
        <AdminEmpty icon={IconPhoto} title="No images yet">
          Open a guide and add an image to one of its sections.
        </AdminEmpty>
      ) : (
        <ImageGrid rows={rows} />
      )}
    </AdminPage>
  )
}
