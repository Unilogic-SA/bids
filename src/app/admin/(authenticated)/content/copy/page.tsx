import type { Metadata } from "next"
import Link from "next/link"

import { CopyEditor, type CopyFieldState } from "@/components/admin/copy-editor"
import { SiteHeader } from "@/components/site-header"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { requireAdminSession } from "@/lib/admin/auth"
import { copy } from "@/lib/content/copy"
import { loadCopyDrafts } from "@/lib/content/copy-drafts"
import { COPY_KEYS, type CopyKey } from "@/lib/content/copy-keys"
import { isPublishingConfigured } from "@/lib/content/publish"
import { createServiceRoleClient } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Site copy",
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
}

export default async function AdminCopyPage() {
  await requireAdminSession("/admin/content/copy")
  const { drafts, failed } = await loadCopyDrafts(createServiceRoleClient())
  const fields: CopyFieldState[] = (Object.keys(COPY_KEYS) as CopyKey[]).map((key) => {
    const draft = drafts[key]
    return { key, live: copy(key), draft: draft ? (draft.text ?? COPY_KEYS[key].default) : null, publishing: draft?.publishing ?? false }
  })

  return (
    <>
      <SiteHeader title="Site copy" />
      <div className="flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-6 lg:px-6">
        <div className="flex flex-col gap-1">
          <h2 className="text-2xl font-semibold tracking-tight">Site copy</h2>
          <p className="text-sm text-muted-foreground">
            Change the words on the public site. Save keeps a draft; it goes live with the next{" "}
            <Link href="/admin/content/publish" className="text-primary underline-offset-4 hover:underline">
              publish
            </Link>
            . Plain text only.
          </p>
        </div>
        {failed ? (
          <Alert variant="destructive">
            <AlertDescription>Saved drafts couldn&apos;t be loaded. Refresh the page before you edit.</AlertDescription>
          </Alert>
        ) : (
          <CopyEditor fields={fields} canPublish={isPublishingConfigured()} />
        )}
      </div>
    </>
  )
}
