import type { Metadata } from "next"

import { ContentPublishPanel } from "@/components/admin/content-publish-panel"
import { AdminPage, AdminProblem } from "@/components/admin/parts"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { requireAdminSession } from "@/lib/admin/auth"
import { isPublishingConfigured, loadPublishOverview } from "@/lib/content/publish"
import { createServiceRoleClient } from "@/lib/supabase/server"

import { NOINDEX } from "../guides/shared"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Publish", robots: NOINDEX }

export default async function AdminPublishPage() {
  await requireAdminSession("/admin/content/publish")
  const configured = isPublishingConfigured()
  const overview = await loadPublishOverview(createServiceRoleClient())

  return (
    <AdminPage title="Publish" description="Saved changes go live together. It takes about 6 to 8 minutes after you press Publish.">
      {!configured ? (
        <Alert>
          <AlertDescription>Publishing isn&apos;t set up yet. Its GitHub App secrets aren&apos;t on the Worker.</AlertDescription>
        </Alert>
      ) : null}
      {overview.failed ? (
        <AdminProblem>Publishing couldn&apos;t be loaded. Refresh the page.</AdminProblem>
      ) : (
        <ContentPublishPanel configured={configured} pending={overview.pending} publishes={overview.publishes} />
      )}
    </AdminPage>
  )
}
