import { createBrowserAuthClient } from "@/lib/supabase/client"
import { descriptiveWorkspaceTitle, type WorkspaceTitleSource } from "@/lib/workspace/titles"
import { readStatuses, type WorkspaceStatuses } from "@/lib/workspace/statuses"
import { addDays } from "@/lib/workspace/todo-dates"
import type { BidStage, WorkspaceTender } from "@/lib/workspace/types"
import { bidItems, inOrder, quoteItems, todoItems, type CalendarBid, type CalendarItem, type CalendarQuote, type CalendarTodo, type DayRange } from "./items"

export type CalendarData = {
  items: CalendarItem[]
  statuses: WorkspaceStatuses
  /** The workspace has a bid being worked on, with or without a date in view. */
  hasBids: boolean
}
type BidRow = { id: string; tender_ocid: string; stage: BidStage; source_available: boolean; tender: WorkspaceTender; tender_snapshot: WorkspaceTender; assignees: string[] | null; next_action: string | null; next_action_due_at: string | null }
type SourceRow = WorkspaceTitleSource & { briefing_venue: string | null }

const MAX_ROWS = 1000
/** Rows asked for by id at once, so the address stays a sensible length. */
const BATCH = 100
const batches = (ids: string[]) => Array.from({ length: Math.ceil(ids.length / BATCH) }, (_, index) => ids.slice(index * BATCH, (index + 1) * BATCH))

/**
 * Everything the calendar shows between two days, read from Supabase by the
 * browser itself, so the Worker does nothing. Row level security decides what
 * comes back, as it does for the Bids page. Throws when it can't be read.
 */
export async function readCalendar(companyId: string, range: DayRange, signal?: AbortSignal): Promise<CalendarData> {
  const supabase = createBrowserAuthClient()
  if (!supabase) throw new Error("Supabase is not configured")
  // Won, lost, withdrawn and archived bids have left the calendar.
  const active = () => supabase.from("workspace_bid_entries").select("id,tender_ocid,stage,source_available,tender,tender_snapshot,assignees,next_action,next_action_due_at").eq("company_id", companyId).is("archived_at", null).is("outcome", null)
  // The database compares these as text and in UTC, so a day is added in front
  // and bidItems() keeps exactly the days asked for.
  const within = (field: string) => `and(${field}.gte.${addDays(range.from, -1)},${field}.lt.${range.to})`
  const abort = signal ?? new AbortController().signal
  const [dated, todos, quotes, statuses] = await Promise.all([
    active().or(`${within("tender->>closing_at")},${within("tender->>briefing_datetime")},${within("next_action_due_at")}`).limit(MAX_ROWS).abortSignal(abort),
    supabase.from("workspace_bid_todos").select("id,bid_id,label,due_on,completed_at,assignee_id").eq("company_id", companyId).gte("due_on", range.from).lt("due_on", range.to).order("due_on").limit(MAX_ROWS).abortSignal(abort),
    // Comes back empty where the workspace doesn't have quotes.
    supabase.from("workspace_quotes").select("id,number,revision,subject,client_name,valid_until,workspace_bid_id").eq("company_id", companyId).eq("status", "sent").gte("valid_until", range.from).lt("valid_until", range.to).order("valid_until").limit(MAX_ROWS).abortSignal(abort),
    supabase.from("workspace_statuses").select("kind,statuses,version").eq("company_id", companyId).abortSignal(abort)
  ])
  if (dated.error || todos.error || quotes.error || statuses.error) throw new Error("Calendar could not be read")
  const rows = (dated.data ?? []) as unknown as BidRow[]
  // The bid of a to-do or quote may have no date of its own in view. One that isn't active doesn't come back, and its to-dos stay out.
  const known = new Set(rows.map((row) => row.id))
  const missing = [...new Set([...todos.data.map((todo) => todo.bid_id as string), ...quotes.data.flatMap((quote) => (quote.workspace_bid_id ? [quote.workspace_bid_id as string] : []))].filter((id) => !known.has(id)))]
  const others = await Promise.all(batches(missing).map((ids) => active().in("id", ids).abortSignal(abort)))
  if (others.some((result) => result.error)) throw new Error("Calendar could not be read")
  rows.push(...others.flatMap((result) => (result.data ?? []) as unknown as BidRow[]))
  let hasBids = rows.length > 0
  if (!hasBids) {
    const any = await active().limit(1).abortSignal(abort)
    if (any.error) throw new Error("Calendar could not be read")
    hasBids = any.data.length > 0
  }
  const sources = await readSources(supabase, rows, abort)
  const bids = rows.map((row): CalendarBid => {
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
      briefing_venue: source?.briefing_venue ?? null,
      assignees: row.assignees ?? [],
      next_action: row.next_action,
      next_action_due_at: row.next_action_due_at
    }
  })
  const items = [...bidItems(bids, range), ...todoItems(todos.data as CalendarTodo[], bids, range), ...quoteItems(quotes.data as CalendarQuote[], bids, range)].sort(inOrder)
  return { items, statuses: readStatuses(statuses.data ?? []), hasBids }
}

/** The official descriptions and briefing venues. Without them an item still shows, under the bid's own title. */
async function readSources(supabase: NonNullable<ReturnType<typeof createBrowserAuthClient>>, rows: BidRow[], signal: AbortSignal) {
  const ids = [...new Set(rows.filter((row) => row.source_available).map((row) => row.tender_ocid))]
  const found = await Promise.all(batches(ids).map((batch) => supabase.from("tenders").select("ocid,bid_description,title_snippet,title,briefing_venue").in("ocid", batch).abortSignal(signal)))
  return new Map(found.flatMap((result) => ((result.data ?? []) as SourceRow[]).map((row) => [row.ocid, row] as const)))
}
