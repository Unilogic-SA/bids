import type { Metadata } from "next"

import { ContentPublishPanel } from "@/components/admin/content-publish-panel"
import { SiteHeader } from "@/components/site-header"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { requireAdminSession } from "@/lib/admin/auth"
import { isPublishingConfigured, loadPublishOverview } from "@/lib/content/publish"
import { createServiceRoleClient } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Publish",
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
}

export default async function AdminPublishPage() {
  await requireAdminSession("/admin/content/publish")
  const configured = isPublishingConfigured()
  const overview = await loadPublishOverview(createServiceRoleClient())

  return (
    <>
      <SiteHeader title="Publish" />
      <div className="flex flex-1 flex-col gap-6 px-4 py-6 lg:px-6">
        <div className="flex flex-col gap-1">
          <h2 className="text-2xl font-semibold tracking-tight">Publish</h2>
          <p className="text-sm text-muted-foreground">
            Saved changes go live together in one update. It takes about 6 to 8 minutes after you press Publish.
          </p>
        </div>
        {!configured ? (
          <Alert>
            <AlertDescription>Publishing isn&apos;t set up yet. Its GitHub App secrets aren&apos;t on the Worker.</AlertDescription>
          </Alert>
        ) : null}
        {overview.failed ? (
          <Alert variant="destructive">
            <AlertDescription>Publishing couldn&apos;t be loaded. Refresh the page.</AlertDescription>
          </Alert>
        ) : (
          <ContentPublishPanel configured={configured} pending={overview.pending} publishes={overview.publishes} />
        )}
      </div>
    </>
  )
}
