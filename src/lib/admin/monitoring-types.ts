/** Shapes and limits for the sync monitor, free of server-only imports so tests can load them. */

export const SYNC_FRESHNESS_WINDOW_HOURS = 26
export const STUCK_SYNC_AFTER_MINUTES = 10

export type AdminSyncRun = {
  id: string
  mode: string
  status: string
  date_from: string | null
  date_to: string | null
  page_size: number | null
  fetched_count: number
  open_count: number
  upserted_tender_count: number
  upserted_document_count: number
  started_at: string
  completed_at: string | null
  message: string | null
  raw_summary?: { sourceMode?: string; coverage?: string; warnings?: string[]; portalTenderCount?: number }
}

export type AdminMonitoringSnapshot = {
  checkedAt: string
  configMissing: boolean
  queryErrors: string[]
  latestRuns: AdminSyncRun[]
  latestSuccessfulRun: AdminSyncRun | null
  latestRun: AdminSyncRun | null
  metrics: {
    totalTenderCount: number
    expiredTenderCount: number
    addedTenderCountLastDay: number
    closingTenderCountNextDay: number
    availableOpenTenderCount: number
    availableOpenTenderWithDocumentCount: number
    totalDocumentCount: number
    runningSyncCount: number
    stuckRunningSyncCount: number
    completedSyncCountLastWindow: number
    failedSyncCountLastWindow: number
  }
}
