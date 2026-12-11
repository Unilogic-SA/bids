import type { Metadata } from "next"
import Link from "next/link"

import { CatalogQuality } from "@/components/admin/catalog-quality"
import { SiteHeader } from "@/components/site-header"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { requireAdminSession } from "@/lib/admin/auth"
import { createAdminDashboard } from "@/lib/admin/dashboard"
import { getAdminMonitoringSnapshot } from "@/lib/admin/monitoring"
import { needsYouRows, syncLogsUrl, weekSentence } from "@/lib/admin/needs-you"
import { loadAdminOverview } from "@/lib/admin/overview"
import { getCatalogQualityChecks } from "@/lib/admin/quality"
import { createServiceRoleClient } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
}

export default async function AdminHomePage() {
  await requireAdminSession("/admin")

  const checkedAt = new Date()
  const [snapshot, qualityChecks, overview] = await Promise.all([
    getAdminMonitoringSnapshot(checkedAt),
    getCatalogQualityChecks(checkedAt.toISOString()),
    loadAdminOverview(createServiceRoleClient(), checkedAt),
  ])
  const dashboard = createAdminDashboard(snapshot)
  const feedNeedsLook = dashboard.health.tone === "attention" || dashboard.health.tone === "offline"
  const latestFailure = snapshot.latestRun?.status === "failed" && snapshot.latestRun.message ? ` Latest failure: ${snapshot.latestRun.message}` : ""
  const rows = needsYouRows({
    ...overview.facts,
    feed: {
      needsLook: feedNeedsLook,
      title: dashboard.health.title,
      detail: `${dashboard.health.description}${latestFailure}`,
      logsUrl: syncLogsUrl(process.env.NEXT_PUBLIC_SUPABASE_URL),
    },
  })

  return (
    <>
      <SiteHeader title="Home" />
      <div className="flex flex-1 flex-col gap-8 px-4 py-6 lg:px-6">
        <section className="flex max-w-3xl flex-col gap-3" aria-labelledby="needs-you-heading">
          <h2 id="needs-you-heading" className="text-2xl font-semibold tracking-tight">
            Needs you
          </h2>
          {overview.requestsFailed ? (
            <Alert variant="destructive">
              <AlertDescription>Some counts couldn&apos;t be loaded. Refresh the page.</AlertDescription>
            </Alert>
          ) : null}
          {rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing needs you right now.</p>
          ) : (
            <ul className="divide-y rounded-lg border">
              {rows.map((row) => (
                <li key={row.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{row.title}</p>
                    <p className="text-sm text-muted-foreground">{row.detail}</p>
                  </div>
                  <Button asChild className="shrink-0">
                    {row.action.external ? (
                      <a href={row.action.href} target="_blank" rel="noreferrer">
                        {row.action.label}
                      </a>
                    ) : (
                      <Link href={row.action.href}>{row.action.label}</Link>
                    )}
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <p className="text-sm text-muted-foreground">{weekSentence(overview.week)}</p>
        </section>
        <div className="-mx-4 lg:-mx-6">
          <CatalogQuality
            checks={qualityChecks}
            sourceDescription={dashboard.rows.find((row) => row.id === "check-source-coverage")?.detail || "Source coverage unavailable."}
          />
        </div>
      </div>
    </>
  )
}
