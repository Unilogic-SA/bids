import type { Metadata } from "next"
import { IconFileText } from "@tabler/icons-react"

import { CatalogQuality } from "@/components/admin/catalog-quality"
import { ADMIN_CARD, ADMIN_LIST, AdminEmpty, AdminFacts, AdminPage, AdminProblem, AdminSearch, AdminSection } from "@/components/admin/parts"
import { RefreshTenders } from "@/components/admin/refresh-tenders"
import { TenderHits } from "@/components/admin/tender-hits"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { requireAdminSession } from "@/lib/admin/auth"
import { createAdminDashboard } from "@/lib/admin/dashboard"
import { getAdminMonitoringSnapshot } from "@/lib/admin/monitoring"
import { syncLogsUrl } from "@/lib/admin/needs-you"
import { getCatalogQualityChecks } from "@/lib/admin/quality"
import { loadSyncRuns, lookupTenders } from "@/lib/admin/tenders"
import { parseLookup, SYNC_RUNS_SHOWN, syncProblem, syncRunDuration } from "@/lib/admin/tenders-rules"
import { createServiceRoleClient } from "@/lib/supabase/server"
import { cn } from "@/lib/utils"

import { NOINDEX } from "../content/guides/shared"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Tenders", robots: NOINDEX }

const timeFormat = new Intl.DateTimeFormat("en-ZA", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Johannesburg" })
const dayFormat = new Intl.DateTimeFormat("en-ZA", { day: "numeric", month: "short", timeZone: "Africa/Johannesburg" })
const formatTime = (value: string | null) => (value ? timeFormat.format(new Date(value)) : "")
const formatDay = (value: string | null) => (value ? dayFormat.format(new Date(value)) : "")
const number = (value: number) => value.toLocaleString("en-ZA")

const RUN_LABELS: Record<string, { label: string; variant: "destructive" | "secondary" | "outline" }> = {
  failed: { label: "Failed", variant: "destructive" },
  running: { label: "Running", variant: "secondary" },
  completed: { label: "Done", variant: "outline" },
  abandoned: { label: "Abandoned", variant: "outline" },
}

export default async function AdminTendersPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  await requireAdminSession("/admin/tenders")
  const query = parseLookup((await searchParams).q)
  const service = createServiceRoleClient()

  // Looking one up doesn't need the feed's whole history.
  if (query) {
    const lookup = await lookupTenders(service, query)
    return (
      <AdminPage title="Tenders" description="Find a tender by its number, OCID or words from its title or description.">
        <AdminSearch action="/admin/tenders" query={query} label="Number, OCID or words" />
        {lookup.failed ? (
          <AdminProblem>The search didn&apos;t work. Try again.</AdminProblem>
        ) : lookup.hits.length === 0 ? (
          <AdminEmpty icon={IconFileText} title="No matches">
            No tender matches &ldquo;{query}&rdquo;.
          </AdminEmpty>
        ) : (
          <TenderHits hits={lookup.hits} />
        )}
      </AdminPage>
    )
  }

  const checkedAt = new Date()
  const [{ runs, failed }, snapshot, qualityChecks] = await Promise.all([loadSyncRuns(service), getAdminMonitoringSnapshot(checkedAt), getCatalogQualityChecks(checkedAt.toISOString())])
  const dashboard = createAdminDashboard(snapshot)
  const { health, cards } = dashboard
  const logsUrl = syncLogsUrl(process.env.NEXT_PUBLIC_SUPABASE_URL)
  const healthy = health.tone === "operational" || health.tone === "syncing"

  return (
    <AdminPage title="Tenders" description="Find a tender by its number, OCID or words from its title or description." actions={<RefreshTenders />}>
      <AdminSearch action="/admin/tenders" query={query} label="Number, OCID or words" />
      <div className="grid items-start gap-x-6 gap-y-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="order-2 flex min-w-0 flex-col gap-8 lg:order-1">
          <AdminSection
            title={`Last ${SYNC_RUNS_SHOWN} refreshes`}
            action={
              logsUrl ? (
                <Button asChild variant="ghost" size="sm" className="-mr-2 text-muted-foreground">
                  <a href={logsUrl} target="_blank" rel="noreferrer">
                    Logs in Supabase
                  </a>
                </Button>
              ) : null
            }
          >
            {failed ? (
              <AdminProblem>Refreshes couldn&apos;t be loaded. Refresh the page.</AdminProblem>
            ) : runs.length === 0 ? (
              <p className="text-sm text-muted-foreground">No refreshes yet.</p>
            ) : (
              <ul className={ADMIN_LIST}>
                {runs.map((run) => {
                  const state = RUN_LABELS[run.status] ?? { label: run.status, variant: "outline" as const }
                  const took = syncRunDuration(run.started_at, run.completed_at)
                  return (
                    <li key={run.id} className="grid gap-x-4 gap-y-1 px-4 py-2.5 text-sm sm:grid-cols-[8rem_6rem_minmax(0,1fr)] sm:items-center">
                      <span className="flex items-center justify-between gap-2 font-medium tabular-nums">
                        {formatTime(run.started_at)}
                        <Badge variant={state.variant} className="sm:hidden">
                          {state.label}
                        </Badge>
                      </span>
                      <Badge variant={state.variant} className="hidden sm:inline-flex">
                        {state.label}
                      </Badge>
                      <span className="min-w-0 text-xs text-muted-foreground tabular-nums">
                        {run.status === "failed" && run.message ? (
                          <span title={run.message} className="mb-0.5 block text-sm wrap-break-word text-foreground">
                            {syncProblem(run.message)}
                          </span>
                        ) : null}
                        {[
                          run.status === "failed" && !run.fetched_count ? null : `${number(run.upserted_tender_count)} saved of ${number(run.fetched_count)} found`,
                          run.date_from && run.date_to ? `${formatDay(run.date_from)} to ${formatDay(run.date_to)}` : run.mode,
                          took ? `took ${took}` : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
          </AdminSection>
        </div>
        <div className="order-1 flex min-w-0 flex-col gap-8 lg:order-2">
          <AdminSection title="Tender feed">
            <div className={cn(ADMIN_CARD, "flex flex-col gap-4 p-4")}>
              <div className="flex flex-col gap-1">
                <p className="flex items-center gap-2 text-sm font-medium">
                  <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", healthy ? "bg-success" : "bg-warning")} />
                  {health.title}
                </p>
                <p className="text-sm text-muted-foreground wrap-break-word">{health.description}</p>
              </div>
              <AdminFacts
                className="border-t pt-4 sm:grid-cols-4 lg:grid-cols-2"
                facts={[
                  { label: "Open tenders", value: cards.availableTenders },
                  { label: "With documents", value: cards.tendersWithDocuments },
                  { label: "Added in 24 hours", value: cards.addedTenders },
                  { label: "Closing in 24 hours", value: cards.closingTenders },
                ]}
              />
            </div>
          </AdminSection>
          <CatalogQuality checks={qualityChecks} sourceDescription={dashboard.rows.find((row) => row.id === "check-source-coverage")?.detail || "Source coverage unavailable."} />
        </div>
      </div>
    </AdminPage>
  )
}
