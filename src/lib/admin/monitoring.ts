import "server-only"

import { createServiceRoleClient, hasSupabaseServiceRoleConfig } from "@/lib/supabase/server"

import { STUCK_SYNC_AFTER_MINUTES, SYNC_FRESHNESS_WINDOW_HOURS, type AdminMonitoringSnapshot, type AdminSyncRun } from "./monitoring-types"

export { STUCK_SYNC_AFTER_MINUTES, SYNC_FRESHNESS_WINDOW_HOURS }
export type { AdminMonitoringSnapshot, AdminSyncRun }

const SYNC_RUN_COLUMNS = [
  "id",
  "mode",
  "status",
  "date_from",
  "date_to",
  "page_size",
  "fetched_count",
  "open_count",
  "upserted_tender_count",
  "upserted_document_count",
  "started_at",
  "completed_at",
  "message",
  "raw_summary",
].join(",")

/** The catalogue's counts read much of the tenders table. A page that only needs the feed's health turns them off. */
export async function getAdminMonitoringSnapshot(checkedAtDate = new Date(), { catalogueCounts = true } = {}): Promise<AdminMonitoringSnapshot> {
  const checkedAt = checkedAtDate.toISOString()

  if (!hasSupabaseServiceRoleConfig()) {
    return emptySnapshot({
      checkedAt,
      configMissing: true,
      queryErrors: [],
    })
  }

  // Sync runs and their messages are admin-only, so read them with the service role.
  const supabase = createServiceRoleClient()
  const daysFromNow = (days: number) => new Date(checkedAtDate.getTime() + days * 86_400_000).toISOString()
  const notCounted = Promise.resolve({ count: 0, error: null })
  const freshnessCutoff = new Date(
    checkedAtDate.getTime() - SYNC_FRESHNESS_WINDOW_HOURS * 60 * 60 * 1_000
  ).toISOString()
  const stuckCutoff = new Date(
    checkedAtDate.getTime() - STUCK_SYNC_AFTER_MINUTES * 60 * 1_000
  ).toISOString()

  const [
    totalTenderResult,
    expiredTenderResult,
    addedTenderResult,
    closingTenderResult,
    latestRunsResult,
    latestSuccessfulRunResult,
    openTenderCountResult,
    openTenderWithDocumentCountResult,
    documentCountResult,
    runningSyncCountResult,
    stuckRunningSyncCountResult,
    completedSyncCountResult,
    failedSyncCountResult,
  ] = await Promise.all([
    catalogueCounts ? supabase.from("tenders").select("ocid", { count: "exact", head: true }) : notCounted,
    catalogueCounts ? supabase.from("tenders").select("ocid", { count: "exact", head: true }).lt("closing_at", checkedAt) : notCounted,
    // created_at has no index. New tenders were published lately, and published_at has one.
    catalogueCounts ? supabase.from("tenders").select("ocid", { count: "exact", head: true })
      .gte("created_at", daysFromNow(-1)).gte("published_at", daysFromNow(-14)) : notCounted,
    catalogueCounts ? supabase.from("tenders").select("ocid", { count: "exact", head: true })
      .in("derived_status", ["open", "closing_today"]).gte("closing_at", checkedAt)
      .lt("closing_at", daysFromNow(1)) : notCounted,
    supabase
      .from("tender_sync_runs")
      .select(SYNC_RUN_COLUMNS)
      .order("started_at", { ascending: false })
      .limit(100),
    supabase
      .from("tender_sync_runs")
      .select(SYNC_RUN_COLUMNS)
      .eq("status", "completed")
      .order("completed_at", { ascending: false, nullsFirst: false })
      .limit(1)
      .maybeSingle(),
    catalogueCounts ? supabase
      .from("tenders")
      .select("ocid", { count: "exact", head: true })
      .in("derived_status", ["open", "closing_today"])
      .gte("closing_at", checkedAt) : notCounted,
    catalogueCounts ? supabase
      .from("tenders")
      .select("ocid", { count: "exact", head: true })
      .in("derived_status", ["open", "closing_today"])
      .gte("closing_at", checkedAt)
      .gt("documents_count", 0) : notCounted,
    catalogueCounts ? supabase
      .from("tender_documents")
      .select("id", { count: "exact", head: true }) : notCounted,
    supabase
      .from("tender_sync_runs")
      .select("id", { count: "exact", head: true })
      .eq("status", "running"),
    supabase
      .from("tender_sync_runs")
      .select("id", { count: "exact", head: true })
      .eq("status", "running")
      .lt("started_at", stuckCutoff),
    supabase
      .from("tender_sync_runs")
      .select("id", { count: "exact", head: true })
      .eq("status", "completed")
      .gte("completed_at", freshnessCutoff),
    supabase
      .from("tender_sync_runs")
      .select("id", { count: "exact", head: true })
      .eq("status", "failed")
      .gte("completed_at", freshnessCutoff),
  ])

  const queryErrors = [
    totalTenderResult.error, expiredTenderResult.error, addedTenderResult.error, closingTenderResult.error,
    latestRunsResult.error,
    latestSuccessfulRunResult.error,
    openTenderCountResult.error,
    openTenderWithDocumentCountResult.error,
    documentCountResult.error,
    runningSyncCountResult.error,
    stuckRunningSyncCountResult.error,
    completedSyncCountResult.error,
    failedSyncCountResult.error,
  ].flatMap((error) => (error ? [error.message] : []))

  const latestRuns = (latestRunsResult.data || []) as unknown as AdminSyncRun[]

  return {
    checkedAt,
    configMissing: false,
    queryErrors,
    latestRuns,
    latestSuccessfulRun:
      (latestSuccessfulRunResult.data as unknown as AdminSyncRun | null) || null,
    latestRun: latestRuns[0] || null,
    metrics: {
      totalTenderCount: totalTenderResult.count || 0,
      expiredTenderCount: expiredTenderResult.count || 0,
      addedTenderCountLastDay: addedTenderResult.count || 0,
      closingTenderCountNextDay: closingTenderResult.count || 0,
      availableOpenTenderCount: openTenderCountResult.count || 0,
      availableOpenTenderWithDocumentCount:
        openTenderWithDocumentCountResult.count || 0,
      totalDocumentCount: documentCountResult.count || 0,
      runningSyncCount: runningSyncCountResult.count || 0,
      stuckRunningSyncCount: stuckRunningSyncCountResult.count || 0,
      completedSyncCountLastWindow: completedSyncCountResult.count || 0,
      failedSyncCountLastWindow: failedSyncCountResult.count || 0,
    },
  }
}

function emptySnapshot({
  checkedAt,
  configMissing,
  queryErrors,
}: {
  checkedAt: string
  configMissing: boolean
  queryErrors: string[]
}): AdminMonitoringSnapshot {
  return {
    checkedAt,
    configMissing,
    queryErrors,
    latestRuns: [],
    latestSuccessfulRun: null,
    latestRun: null,
    metrics: {
      totalTenderCount: 0,
      expiredTenderCount: 0,
      addedTenderCountLastDay: 0,
      closingTenderCountNextDay: 0,
      availableOpenTenderCount: 0,
      availableOpenTenderWithDocumentCount: 0,
      totalDocumentCount: 0,
      runningSyncCount: 0,
      stuckRunningSyncCount: 0,
      completedSyncCountLastWindow: 0,
      failedSyncCountLastWindow: 0,
    },
  }
}
