import type {
  AdminMonitoringSnapshot,
  AdminSyncRun,
} from "@/lib/admin/monitoring-types"
import {
  STUCK_SYNC_AFTER_MINUTES,
  SYNC_FRESHNESS_WINDOW_HOURS,
} from "@/lib/admin/monitoring-types"

const DATE_FORMAT = new Intl.DateTimeFormat("en-ZA", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Johannesburg",
})

const NUMBER_FORMAT = new Intl.NumberFormat("en-ZA")

export type AdminHealthState = {
  label: string
  tone: "operational" | "syncing" | "attention" | "offline"
  title: string
  description: string
}

export type AdminSectionCards = {
  health: AdminHealthState
  checkedAt: string
  freshness: string
  freshnessDescription: string
  availableTenders: string
  availableTendersDescription: string
  totalTenders: string
  expiredTenders: string
  addedTenders: string
  closingTenders: string
  totalDocuments: string
  documentCoverage: number
}

export type AdminDashboardRow = {
  id: string
  name: string
  category: "Sync run" | "System check" | "Runner"
  status: string
  observedAt: string
  duration: string
  volume: string
  documents: string
  detail: string
  reference: string
  metrics: {
    fetched: number
    tenders: number
    documents: number
  }
}

export function createAdminDashboard(snapshot: AdminMonitoringSnapshot) {
  const health = getHealthState(snapshot)
  const documentCoverage = getDocumentCoverage(snapshot)

  const cards: AdminSectionCards = {
    health,
    checkedAt: formatDate(snapshot.checkedAt),
    freshness: snapshot.queryErrors.length || snapshot.configMissing ? "Unavailable" : getLatestSuccessfulAge(snapshot) || "No success",
    freshnessDescription: snapshot.latestSuccessfulRun?.completed_at
      ? `Last success ${formatDate(snapshot.latestSuccessfulRun.completed_at)}`
      : "No completed sync run is available.",
    availableTenders: formatNumber(snapshot.metrics.availableOpenTenderCount),
    availableTendersDescription: `${formatNumber(
      snapshot.metrics.availableOpenTenderWithDocumentCount
    )} have documents attached.`,
    totalTenders: formatNumber(snapshot.metrics.totalTenderCount),
    expiredTenders: formatNumber(snapshot.metrics.expiredTenderCount),
    addedTenders: formatNumber(snapshot.metrics.addedTenderCountLastDay),
    closingTenders: formatNumber(snapshot.metrics.closingTenderCountNextDay),
    totalDocuments: formatNumber(snapshot.metrics.totalDocumentCount),
    documentCoverage,
  }

  const rows: AdminDashboardRow[] = [
    ...snapshot.latestRuns.map((run) => toSyncRunRow(run, snapshot.checkedAt)),
    ...getSystemCheckRows(snapshot),
    ...getRunnerRows(snapshot),
  ]

  if (snapshot.queryErrors.length || snapshot.configMissing) {
    for (const key of ["availableTenders", "totalTenders", "expiredTenders", "addedTenders", "closingTenders", "totalDocuments"] as const) cards[key] = "—"
  }
  return { cards, health, rows }
}

function toSyncRunRow(run: AdminSyncRun, checkedAt: string): AdminDashboardRow {
  return {
    id: `sync-${run.id}`,
    name: `${formatStatus(run.mode)} sync`,
    category: "Sync run",
    status: run.status === "running" && new Date(checkedAt).getTime() - new Date(run.started_at).getTime() > STUCK_SYNC_AFTER_MINUTES * 60_000
      ? "Stalled" : run.raw_summary?.sourceMode === "portal_active_fallback" && run.status === "completed"
        ? "Recovered · portal" : formatStatus(run.status),
    observedAt: formatDate(run.started_at),
    duration: formatRunDuration(run, checkedAt),
    volume: `${formatNumber(run.fetched_count)} fetched · ${formatNumber(
      run.upserted_tender_count
    )} tenders`,
    documents: formatNumber(run.upserted_document_count),
    detail: `${formatSyncWindow(run)}. ${run.message || ""} ${(run.raw_summary?.warnings || []).join(" ")}`.trim(),
    reference: run.id,
    metrics: {
      fetched: run.fetched_count,
      tenders: run.upserted_tender_count,
      documents: run.upserted_document_count,
    },
  }
}

function getSystemCheckRows(
  snapshot: AdminMonitoringSnapshot
): AdminDashboardRow[] {
  const checkedAt = formatDate(snapshot.checkedAt)
  const latestSuccessAgeMs = snapshot.latestSuccessfulRun?.completed_at
    ? new Date(snapshot.checkedAt).getTime() -
      new Date(snapshot.latestSuccessfulRun.completed_at).getTime()
    : null
  const staleAfterMs = SYNC_FRESHNESS_WINDOW_HOURS * 60 * 60 * 1_000

  return [
    {
      id: "check-source-coverage",
      name: "Source coverage",
      status: !snapshot.latestSuccessfulRun || snapshot.configMissing || snapshot.queryErrors.length ? "Unavailable"
        : snapshot.latestSuccessfulRun.raw_summary?.sourceMode === "portal_active_fallback" ? "Degraded" : "OCDS",
      detail: !snapshot.latestSuccessfulRun || snapshot.configMissing || snapshot.queryErrors.length
        ? "Source coverage could not be established from a completed sync. Refresh monitoring and inspect sync history."
        : snapshot.latestSuccessfulRun.raw_summary?.sourceMode === "portal_active_fallback"
        ? `The latest portal refresh reported ${formatNumber(snapshot.latestSuccessfulRun.raw_summary.portalTenderCount || 0)} active listings. Historical OCDS reconciliation is unavailable; older catalog records remain preserved for source re-verification.`
        : "The last refresh covered notices by the date they were published. Older notices may have changed since.",
      volume: snapshot.latestSuccessfulRun?.raw_summary?.portalTenderCount != null
        ? `${formatNumber(snapshot.latestSuccessfulRun.raw_summary.portalTenderCount)} portal listings` : "Not reported",
    },
    {
      id: "check-supabase-reads",
      name: "Supabase reads",
      status:
        snapshot.configMissing || snapshot.queryErrors.length > 0
          ? "Attention"
          : "OK",
      detail: snapshot.configMissing
        ? "Public Supabase configuration is missing."
        : snapshot.queryErrors.length > 0
          ? snapshot.queryErrors.slice(0, 3).join(" ")
          : "Public read queries are returning data.",
      volume: `${formatNumber(snapshot.queryErrors.length)} query errors`,
    },
    {
      id: "check-successful-sync-freshness",
      name: "Successful sync freshness",
      status:
        latestSuccessAgeMs === null || latestSuccessAgeMs > staleAfterMs
          ? "Attention"
          : "OK",
      detail: snapshot.latestSuccessfulRun?.completed_at
        ? `Latest success completed ${formatDate(
            snapshot.latestSuccessfulRun.completed_at
          )}.`
        : "No successful sync run has been recorded.",
      volume: getLatestSuccessfulAge(snapshot) || "No success",
    },
    {
      id: "check-stuck-running-rows",
      name: "Stuck running rows",
      status:
        snapshot.metrics.stuckRunningSyncCount > 0 ? "Attention" : "OK",
      detail: `${snapshot.metrics.stuckRunningSyncCount === 1 ? "One has" : `${formatNumber(snapshot.metrics.stuckRunningSyncCount)} have`} been running for over ${STUCK_SYNC_AFTER_MINUTES} minutes.`,
      volume: formatNumber(snapshot.metrics.stuckRunningSyncCount),
    },
    {
      id: "check-recent-failures",
      name: "Recent failures",
      status:
        snapshot.metrics.failedSyncCountLastWindow > 0 ? "Attention" : "OK",
      detail: `${formatNumber(
        snapshot.metrics.failedSyncCountLastWindow
      )} failures in the last ${SYNC_FRESHNESS_WINDOW_HOURS} hours.`,
      volume: formatNumber(snapshot.metrics.failedSyncCountLastWindow),
    },
  ].map((row) => ({
    ...row,
    category: "System check" as const,
    observedAt: checkedAt,
    duration: "—",
    documents: "—",
    reference: row.id,
    metrics: {
      fetched: 0,
      tenders: 0,
      documents: 0,
    },
  }))
}

function getRunnerRows(snapshot: AdminMonitoringSnapshot): AdminDashboardRow[] {
  const observedAt = formatDate(snapshot.checkedAt)
  const latestStartedAt = snapshot.latestRun?.started_at
    ? formatDate(snapshot.latestRun.started_at)
    : "not available"

  return [
    {
      id: "runner-running",
      name: "Running syncs",
      status: snapshot.metrics.runningSyncCount > 0 ? "Running" : "Idle",
      volume: formatNumber(snapshot.metrics.runningSyncCount),
      detail: `The latest run started ${latestStartedAt}.`,
    },
    {
      id: "runner-stuck",
      name: `Older than ${STUCK_SYNC_AFTER_MINUTES} minutes`,
      status:
        snapshot.metrics.stuckRunningSyncCount > 0 ? "Attention" : "OK",
      volume: formatNumber(snapshot.metrics.stuckRunningSyncCount),
      detail: "Running rows beyond the stuck-run threshold.",
    },
    {
      id: "runner-completed",
      name: `Completed in ${SYNC_FRESHNESS_WINDOW_HOURS} hours`,
      status: "Completed",
      volume: formatNumber(snapshot.metrics.completedSyncCountLastWindow),
      detail: "Successful sync runs inside the freshness window.",
    },
    {
      id: "runner-failed",
      name: `Failed in ${SYNC_FRESHNESS_WINDOW_HOURS} hours`,
      status:
        snapshot.metrics.failedSyncCountLastWindow > 0 ? "Failed" : "OK",
      volume: formatNumber(snapshot.metrics.failedSyncCountLastWindow),
      detail: "Failed sync runs inside the freshness window.",
    },
  ].map((row) => ({
    ...row,
    category: "Runner" as const,
    observedAt,
    duration: "—",
    documents: "—",
    reference: row.id,
    metrics: {
      fetched: 0,
      tenders: 0,
      documents: 0,
    },
  }))
}

function getHealthState(snapshot: AdminMonitoringSnapshot): AdminHealthState {
  if (snapshot.configMissing) {
    return {
      label: "Offline",
      tone: "offline",
      title: "The database isn't connected",
      description:
        "This server has no Supabase settings, so nothing can be checked.",
    }
  }

  if (snapshot.queryErrors.length > 0) {
    return {
      label: "Attention",
      tone: "attention",
      title: "The tender feed couldn't be checked",
      description: "Some checks didn't get an answer from the database. Refresh the page.",
    }
  }

  if (snapshot.metrics.stuckRunningSyncCount > 0) {
    return {
      label: "Attention",
      tone: "attention",
      title: "A tender refresh is stuck",
      description: `${snapshot.metrics.stuckRunningSyncCount === 1 ? "One has" : `${formatNumber(snapshot.metrics.stuckRunningSyncCount)} have`} been running for over ${STUCK_SYNC_AFTER_MINUTES} minutes.`,
    }
  }

  if (!snapshot.latestSuccessfulRun?.completed_at) {
    return {
      label: "Attention",
      tone: "attention",
      title: "Tenders haven't been refreshed yet",
      description: "The first refresh hasn't finished.",
    }
  }

  const latestSuccessAgeMs =
    new Date(snapshot.checkedAt).getTime() -
    new Date(snapshot.latestSuccessfulRun.completed_at).getTime()
  const staleAfterMs = SYNC_FRESHNESS_WINDOW_HOURS * 60 * 60 * 1_000

  if (latestSuccessAgeMs > staleAfterMs) {
    return {
      label: "Attention",
      tone: "attention",
      title: "Tenders are out of date",
      description: `The last refresh that worked was over ${SYNC_FRESHNESS_WINDOW_HOURS} hours ago.`,
    }
  }

  const sourceWarnings = snapshot.latestSuccessfulRun?.raw_summary?.warnings || []
  if (sourceWarnings.length) {
    return {
      label: "Degraded", tone: "attention",
      title: snapshot.latestSuccessfulRun?.raw_summary?.sourceMode === "portal_active_fallback"
        ? "Using the backup source" : "The source sent a warning",
      description: sourceWarnings.join(" "),
    }
  }

  if (snapshot.metrics.failedSyncCountLastWindow > 0) {
    return {
      label: "Attention",
      tone: "attention",
      title: "A tender refresh failed recently",
      description: `${formatNumber(snapshot.metrics.failedSyncCountLastWindow)} failed in the last ${SYNC_FRESHNESS_WINDOW_HOURS} hours. Tenders are still up to date from the ones that worked.`,
    }
  }

  if (snapshot.metrics.runningSyncCount > 0) {
    return {
      label: "Syncing",
      tone: "syncing",
      title: "Refreshing tenders now",
      description: "Tenders are up to date and a new refresh is running.",
    }
  }

  return {
    label: "Operational",
    tone: "operational",
    title: "Tenders are up to date",
    description: "Refreshes are running on time.",
  }
}

function getLatestSuccessfulAge(snapshot: AdminMonitoringSnapshot) {
  const completedAt = snapshot.latestSuccessfulRun?.completed_at
  if (!completedAt) return null

  const ageMs =
    new Date(snapshot.checkedAt).getTime() - new Date(completedAt).getTime()
  return `${formatDuration(Math.max(0, ageMs))} ago`
}

function getDocumentCoverage(snapshot: AdminMonitoringSnapshot) {
  if (snapshot.metrics.availableOpenTenderCount === 0) return 0

  return Math.round(
    (snapshot.metrics.availableOpenTenderWithDocumentCount /
      snapshot.metrics.availableOpenTenderCount) *
      100
  )
}

function formatSyncWindow(run: AdminSyncRun) {
  if (run.date_from && run.date_to) return `${run.date_from} to ${run.date_to}`
  if (run.date_from) return `From ${run.date_from}`
  if (run.date_to) return `Until ${run.date_to}`
  return "Window not set"
}

function formatRunDuration(run: AdminSyncRun, checkedAt: string) {
  const startedAt = new Date(run.started_at).getTime()
  const endedAt = run.completed_at
    ? new Date(run.completed_at).getTime()
    : new Date(checkedAt).getTime()

  return formatDuration(Math.max(0, endedAt - startedAt))
}

function formatDuration(ms: number) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1_000))
  const hours = Math.floor(totalSeconds / 3_600)
  const minutes = Math.floor((totalSeconds % 3_600) / 60)
  const seconds = totalSeconds % 60

  if (hours > 0) return `${hours}h ${minutes}m`
  if (minutes > 0) return `${minutes}m ${seconds}s`
  return `${seconds}s`
}

function formatDate(value: string) {
  return `${DATE_FORMAT.format(new Date(value))} SAST`
}

function formatNumber(value: number) {
  return NUMBER_FORMAT.format(value)
}

function formatStatus(status: string) {
  return status.replace(/_/g, " ")
}
