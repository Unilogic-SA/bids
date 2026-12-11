import type { Metadata } from "next"
import Link from "next/link"

import { CatalogQuality } from "@/components/admin/catalog-quality"
import { RefreshTenders } from "@/components/admin/refresh-tenders"
import { SiteHeader } from "@/components/site-header"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { requireAdminSession } from "@/lib/admin/auth"
import { createAdminDashboard } from "@/lib/admin/dashboard"
import { getAdminMonitoringSnapshot } from "@/lib/admin/monitoring"
import { syncLogsUrl } from "@/lib/admin/needs-you"
import { getCatalogQualityChecks } from "@/lib/admin/quality"
import { loadSyncRuns, lookupTenders } from "@/lib/admin/tenders"
import { parseLookup, SYNC_RUNS_SHOWN, syncRunDuration } from "@/lib/admin/tenders-rules"
import { createServiceRoleClient } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Tenders", robots: { index: false, follow: false, googleBot: { index: false, follow: false } } }

const timeFormat = new Intl.DateTimeFormat("en-ZA", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Johannesburg" })
const dayFormat = new Intl.DateTimeFormat("en-ZA", { day: "numeric", month: "short", timeZone: "Africa/Johannesburg" })
const formatTime = (value: string | null) => (value ? timeFormat.format(new Date(value)) : "")
const formatDay = (value: string | null) => (value ? dayFormat.format(new Date(value)) : "")

function statusBadge(status: string) {
  if (status === "failed") return <Badge variant="destructive">Failed</Badge>
  if (status === "running") return <Badge variant="secondary">Running</Badge>
  if (status === "completed") return <Badge variant="outline">Done</Badge>
  if (status === "abandoned") return <Badge variant="outline">Abandoned</Badge>
  return <Badge variant="outline">{status}</Badge>
}

export default async function AdminTendersPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  await requireAdminSession("/admin/tenders")
  const query = parseLookup((await searchParams).q)
  const service = createServiceRoleClient()
  const checkedAt = new Date()
  const [{ runs, failed }, snapshot, qualityChecks, lookup] = await Promise.all([
    loadSyncRuns(service),
    getAdminMonitoringSnapshot(checkedAt),
    getCatalogQualityChecks(checkedAt.toISOString()),
    query ? lookupTenders(service, query) : Promise.resolve(null),
  ])
  const dashboard = createAdminDashboard(snapshot)
  const logsUrl = syncLogsUrl(process.env.NEXT_PUBLIC_SUPABASE_URL)

  return (
    <>
      <SiteHeader title="Tenders" />
      <div className="flex flex-1 flex-col gap-8 px-4 py-6 lg:px-6">
        <section className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <h2 className="text-2xl font-semibold tracking-tight">Tenders</h2>
            <p className="text-sm text-muted-foreground">
              {dashboard.health.title}. {dashboard.health.description}
            </p>
          </div>
          <RefreshTenders />
        </section>

        <section className="flex flex-col gap-3" aria-labelledby="lookup-heading">
          <h3 id="lookup-heading" className="text-lg font-semibold">
            Find a tender
          </h3>
          <form method="get" role="search" className="flex max-w-xl flex-wrap items-center gap-2">
            <Input name="q" type="search" defaultValue={query} placeholder="OCID, tender number or title words" aria-label="OCID, tender number or title words" className="min-w-0 flex-1" />
            <Button type="submit">Find</Button>
            {query ? (
              <Button asChild variant="ghost">
                <Link href="/admin/tenders">Clear</Link>
              </Button>
            ) : null}
          </form>
          {lookup?.failed ? (
            <Alert variant="destructive">
              <AlertDescription>The lookup didn&apos;t work. Try again.</AlertDescription>
            </Alert>
          ) : lookup && lookup.hits.length === 0 ? (
            <p className="text-sm text-muted-foreground">No tender matches that.</p>
          ) : lookup ? (
            <ul className="flex flex-col divide-y rounded-lg border">
              {lookup.hits.map((hit) => (
                <li key={hit.ocid} className="flex flex-col gap-0.5 px-4 py-3">
                  <Link href={`/admin/tenders/${encodeURIComponent(hit.ocid)}`} className="font-medium underline-offset-4 hover:underline">
                    {hit.title || hit.tender_no}
                  </Link>
                  {hit.admin_hidden_at ? (
                    <Badge variant="secondary" className="self-start">
                      Hidden
                    </Badge>
                  ) : null}
                  <span className="text-xs text-muted-foreground">
                    {[hit.tender_no, hit.buyer_name, hit.closing_at ? `Closes ${formatDay(hit.closing_at)}` : null, hit.derived_status].filter(Boolean).join(" · ")}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </section>

        <section className="flex flex-col gap-3" aria-labelledby="runs-heading">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 id="runs-heading" className="text-lg font-semibold">
              Last {SYNC_RUNS_SHOWN} sync runs
            </h3>
            {logsUrl ? (
              <a href={logsUrl} target="_blank" rel="noreferrer" className="text-sm underline underline-offset-4">
                Sync logs in Supabase
              </a>
            ) : null}
          </div>
          {failed ? (
            <Alert variant="destructive">
              <AlertDescription>Sync runs couldn&apos;t be loaded. Refresh the page.</AlertDescription>
            </Alert>
          ) : runs.length === 0 ? (
            <p className="text-sm text-muted-foreground">No sync runs yet.</p>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Started</TableHead>
                    <TableHead>Result</TableHead>
                    <TableHead>Window</TableHead>
                    <TableHead>Took</TableHead>
                    <TableHead className="text-right">Fetched</TableHead>
                    <TableHead className="text-right">Saved</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {runs.map((run) => (
                    <TableRow key={run.id}>
                      <TableCell className="whitespace-nowrap">{formatTime(run.started_at)}</TableCell>
                      <TableCell>
                        <div className="flex flex-col items-start gap-1">
                          {statusBadge(run.status)}
                          {run.status === "failed" && run.message ? <span className="max-w-md text-xs text-muted-foreground">{run.message}</span> : null}
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {run.date_from && run.date_to ? `${formatDay(run.date_from)} to ${formatDay(run.date_to)}` : run.mode}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{syncRunDuration(run.started_at, run.completed_at) ?? ""}</TableCell>
                      <TableCell className="text-right tabular-nums">{run.fetched_count.toLocaleString("en-ZA")}</TableCell>
                      <TableCell className="text-right tabular-nums">{run.upserted_tender_count.toLocaleString("en-ZA")}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </section>

        <CatalogQuality
          checks={qualityChecks}
          sourceDescription={dashboard.rows.find((row) => row.id === "check-source-coverage")?.detail || "Source coverage unavailable."}
        />
      </div>
    </>
  )
}
