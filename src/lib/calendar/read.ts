import { createBrowserAuthClient } from "@/lib/supabase/client"
import { descriptiveWorkspaceTitle, type WorkspaceTitleSource } from "@/lib/workspace/titles"
import { readStatuses, type WorkspaceStatuses } from "@/lib/workspace/statuses"
import { addDays } from "@/lib/workspace/todo-dates"
import type { BidStage, WorkspaceTender } from "@/lib/workspace/types"
import { bidItems, type CalendarBid, type CalendarItem, type DayRange } from "./items"

export type CalendarData = {
  items: CalendarItem[]
  statuses: WorkspaceStatuses
  /** The workspace has a bid being worked on, with or without a date in view. */
  hasBids: boolean
}
type BidRow = { id: string; tender_ocid: string; stage: BidStage; source_available: boolean; tender: WorkspaceTender; tender_snapshot: WorkspaceTender }
type SourceRow = WorkspaceTitleSource & { briefing_venue: string | null }

const MAX_BIDS = 500
/** Tenders asked for at once, so the address stays a sensible length. */
const BATCH = 100

/**
 * Everything the calendar shows between two days, read from Supabase by the
 * browser itself, so the Worker does nothing. Row level security decides what
 * comes back, as it does for the Bids page. Throws when it can't be read.
 */
export async function readCalendar(companyId: string, range: DayRange, signal?: AbortSignal): Promise<CalendarData> {
  const supabase = createBrowserAuthClient()
  if (!supabase) throw new Error("Supabase is not configured")
  // Won, lost, withdrawn and archived bids have left the calendar.
  const active = () => supabase.from("workspace_bid_entries").select("id,tender_ocid,stage,source_available,tender,tender_snapshot").eq("company_id", companyId).is("archived_at", null).is("outcome", null)
  // The database compares these as text and in UTC, so a day is added in front
  // and bidItems() keeps exactly the days asked for.
  const within = (field: string) => `and(tender->>${field}.gte.${addDays(range.from, -1)},tender->>${field}.lt.${range.to})`
  const abort = signal ?? new AbortController().signal
  const [bids, statuses] = await Promise.all([
    active().or(`${within("closing_at")},${within("briefing_datetime")}`).limit(MAX_BIDS).abortSignal(abort),
    supabase.from("workspace_statuses").select("kind,statuses,version").eq("company_id", companyId).abortSignal(abort)
  ])
  if (bids.error || statuses.error) throw new Error("Calendar could not be read")
  const rows = (bids.data ?? []) as unknown as BidRow[]
  let hasBids = rows.length > 0
  if (!hasBids) {
    const any = await active().limit(1).abortSignal(abort)
    if (any.error) throw new Error("Calendar could not be read")
    hasBids = any.data.length > 0
  }
  const sources = await readSources(supabase, rows, abort)
  const entries = rows.map((row): CalendarBid => {
    const source = row.source_available ? sources.get(row.tender_ocid) : undefined
    const title = descriptiveWorkspaceTitle(source, row.tender.title?.trim() || row.tender_snapshot.title)
    return {
      id: row.id,
      stage: row.stage,
      title: title || row.tender.tender_no || "Saved tender",
      buyer: row.tender.buyer_name,
      closing_at: row.tender.closing_at,
      briefing_datetime: row.tender.briefing_datetime,
      compulsory_briefing: row.tender.compulsory_briefing,
      briefing_venue: source?.briefing_venue ?? null
    }
  })
  return { items: bidItems(entries, range), statuses: readStatuses(statuses.data ?? []), hasBids }
}

/** The official descriptions and briefing venues. Without them an item still shows, under the bid's own title. */
async function readSources(supabase: NonNullable<ReturnType<typeof createBrowserAuthClient>>, rows: BidRow[], signal: AbortSignal) {
  const ids = [...new Set(rows.filter((row) => row.source_available).map((row) => row.tender_ocid))]
  const batches = Array.from({ length: Math.ceil(ids.length / BATCH) }, (_, index) => ids.slice(index * BATCH, (index + 1) * BATCH))
  const found = await Promise.all(batches.map((batch) => supabase.from("tenders").select("ocid,bid_description,title_snippet,title,briefing_venue").in("ocid", batch).abortSignal(signal)))
  return new Map(found.flatMap((result) => ((result.data ?? []) as SourceRow[]).map((row) => [row.ocid, row] as const)))
}
