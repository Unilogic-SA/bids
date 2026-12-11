import type { Metadata } from "next"

import { ImageGrid } from "@/components/admin/image-grid"
import { SiteHeader } from "@/components/site-header"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { requireAdminSession } from "@/lib/admin/auth"
import { imageRows, loadImageDrafts } from "@/lib/content/image-drafts"
import { createServiceRoleClient } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Images", robots: { index: false, follow: false, googleBot: { index: false, follow: false } } }

export default async function AdminImagesPage() {
  await requireAdminSession("/admin/content/images")
  const { drafts, failed } = await loadImageDrafts(createServiceRoleClient(), true)
  const rows = imageRows(drafts)

  return (
    <>
      <SiteHeader title="Images" />
      <div className="flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6 lg:px-6">
        <div className="flex flex-col gap-1">
          <h2 className="text-2xl font-semibold tracking-tight">Images</h2>
          <p className="text-sm text-muted-foreground">Images used in guides. Upload them from a guide&apos;s sections. An image a guide uses can&apos;t be deleted.</p>
        </div>
        {failed ? (
          <Alert variant="destructive">
            <AlertDescription>Uploads that aren&apos;t published yet couldn&apos;t be loaded.</AlertDescription>
          </Alert>
        ) : null}
        {rows.length === 0 ? <p className="text-sm text-muted-foreground">No images yet.</p> : <ImageGrid rows={rows} />}
      </div>
    </>
  )
}
