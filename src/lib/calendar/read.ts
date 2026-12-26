import { createBrowserAuthClient } from "@/lib/supabase/client"
import { descriptiveWorkspaceTitle, type WorkspaceTitleSource } from "@/lib/workspace/titles"
import { readStatuses, type WorkspaceStatuses } from "@/lib/workspace/statuses"
import { addDays } from "@/lib/workspace/todo-dates"
import type { BidStage } from "@/lib/workspace/types"
import { bidItems, inOrder, type CalendarBid, type CalendarItem, type DayRange } from "./items"

export type CalendarData = {
  /** In order of time. */
  items: CalendarItem[]
  statuses: WorkspaceStatuses
  /** The workspace has a tender in it, with or without a date in view. */
  hasBids: boolean
}
type BidRow = Pick<CalendarBid, "id" | "buyer" | "closing_at" | "briefing_datetime" | "compulsory_briefing"> & {
  stage: BidStage
  tender_ocid: string
  source_available: boolean
  title: string | null
  tender_no: string | null
  saved_title: string | null
}
type SourceRow = WorkspaceTitleSource & { briefing_venue: string | null }

/** Only the parts of the tender the calendar shows; the whole of it is several times the size. */
const BID_COLUMNS =
  "id,stage,tender_ocid,source_available,title:tender->>title,tender_no:tender->>tender_no,buyer:tender->>buyer_name,closing_at:tender->>closing_at,briefing_datetime:tender->>briefing_datetime,compulsory_briefing:tender->compulsory_briefing,saved_title:tender_snapshot->>title"
const MAX_ROWS = 1000
/** Rows asked for by id at once, so the address stays a sensible length. */
const BATCH = 100
const batches = (ids: string[]) => Array.from({ length: Math.ceil(ids.length / BATCH) }, (_, index) => ids.slice(index * BATCH, (index + 1) * BATCH))

/**
 * Everything the calendar shows in these ranges, read from Supabase by the
 * browser itself, so the Worker does nothing. Row level security decides what
 * comes back, as it does for the Bids page. Throws when it can't be read.
 */
export async function readCalendar(companyId: string, ranges: DayRange[], signal?: AbortSignal): Promise<CalendarData> {
  const supabase = createBrowserAuthClient()
  if (!supabase) throw new Error("Supabase is not configured")
  // Won, lost, withdrawn and archived bids have left the calendar.
  const active = () => supabase.from("workspace_bid_entries").select(BID_COLUMNS).eq("company_id", companyId).is("archived_at", null).is("outcome", null)
  // The database compares these as text and in UTC, so a day is added in front
  // and bidItems() keeps exactly the days asked for.
  const within = (field: string) =>
    ranges.map(({ from, to }) => (to ? `and(${field}.gte.${addDays(from, -1)},${field}.lt.${to})` : `${field}.gte.${addDays(from, -1)}`)).join(",")
  const abort = signal ?? new AbortController().signal
  const [dated, statuses] = await Promise.all([
    active().or(`${within("tender->>closing_at")},${within("tender->>briefing_datetime")}`).limit(MAX_ROWS).abortSignal(abort),
    supabase.from("workspace_statuses").select("kind,statuses,version").eq("company_id", companyId).abortSignal(abort)
  ])
  if (dated.error || statuses.error) throw new Error("Calendar could not be read")
  const rows = (dated.data ?? []) as unknown as BidRow[]
  let hasBids = rows.length > 0
  if (!hasBids) {
    const any = await active().limit(1).abortSignal(abort)
    if (any.error) throw new Error("Calendar could not be read")
    hasBids = any.data.length > 0
  }
  const sources = await readSources(supabase, rows, abort)
  const bids = rows.map((row): CalendarBid => {
    const source = row.source_available ? sources.get(row.tender_ocid) : undefined
    return {
      ...row,
      title: descriptiveWorkspaceTitle(source, row.title?.trim() || row.saved_title) || row.tender_no || "Saved tender",
      briefing_venue: source?.briefing_venue ?? null
    }
  })
  return { items: bidItems(bids, ranges).sort(inOrder), statuses: readStatuses(statuses.data ?? []), hasBids }
}

/** The official descriptions and briefing venues. Without them an item still shows, under the bid's own title. */
async function readSources(supabase: NonNullable<ReturnType<typeof createBrowserAuthClient>>, rows: BidRow[], signal: AbortSignal) {
  const ids = [...new Set(rows.filter((row) => row.source_available).map((row) => row.tender_ocid))]
  const found = await Promise.all(batches(ids).map((batch) => supabase.from("tenders").select("ocid,bid_description,title_snippet,title,briefing_venue").in("ocid", batch).abortSignal(signal)))
  return new Map(found.flatMap((result) => ((result.data ?? []) as SourceRow[]).map((row) => [row.ocid, row] as const)))
}
