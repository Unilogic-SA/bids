import type { Metadata } from "next"

import { CopyEditor, type CopyFieldState } from "@/components/admin/copy-editor"
import { AdminPage, AdminProblem } from "@/components/admin/parts"
import { requireAdminSession } from "@/lib/admin/auth"
import { copy } from "@/lib/content/copy"
import { loadCopyDrafts } from "@/lib/content/copy-drafts"
import { COPY_KEYS, type CopyKey } from "@/lib/content/copy-keys"
import { isPublishingConfigured } from "@/lib/content/publish"
import { createServiceRoleClient } from "@/lib/supabase/server"

import { NOINDEX } from "../guides/shared"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Site copy", robots: NOINDEX }

export default async function AdminCopyPage() {
  await requireAdminSession("/admin/content/copy")
  const { drafts, failed } = await loadCopyDrafts(createServiceRoleClient())
  const fields: CopyFieldState[] = (Object.keys(COPY_KEYS) as CopyKey[]).map((key) => {
    const draft = drafts[key]
    return { key, live: copy(key), draft: draft ? (draft.text ?? COPY_KEYS[key].default) : null, publishing: draft?.publishing ?? false }
  })

  return (
    <AdminPage title="Site copy" description="Change the words on the public site. Saving keeps a draft; it goes live when you publish." className="flex-1">
      {failed ? <AdminProblem>Saved drafts couldn&apos;t be loaded. Refresh the page before you edit.</AdminProblem> : <CopyEditor fields={fields} canPublish={isPublishingConfigured()} />}
    </AdminPage>
  )
}
