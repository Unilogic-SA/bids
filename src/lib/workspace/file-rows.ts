import "server-only"
import { placeCopy } from "@/lib/fill-in/copies"
import { BID_FILE_COLUMNS, BID_FILE_LIMIT, bidFileExtension, bidFilePath, cleanFileName, type BidFile } from "./files"
import { removeStoredFiles } from "./file-storage"
import type { workspaceClient } from "./query"

type Client = Pick<NonNullable<Awaited<ReturnType<typeof workspaceClient>>>, "supabase" | "companyId">
export type Failure = { ok: false; message: string }
export type BidFileResult = { ok: true; file: BidFile } | Failure
/** `alone`: no one else's copy of the form is beside it. `moved`: the bid went on to Preparing. */
export type FilledCopyResult = { ok: true; file: BidFile; alone: boolean; moved: boolean } | Failure
/** `filledFrom` is the tender document; `replaces` is the copy that was opened. */
export type FilledCopy = { id: string; name: string; filledFrom: string; replaces: string | null }

const fail = (message: string): Failure => ({ ok: false, message })
export const UPLOAD_FAILED = "Didn’t upload. Try again."
export const COPY_UNSAVED = "Your copy could not be saved. Try again."
export const BID_GONE = "This bid is no longer available."
export const BID_FULL = `A bid can hold ${BID_FILE_LIMIT} files. Delete one to add another.`

/** Gives an uploaded file its row on the bid. Adding the same one again answers with the first. */
export async function insertBidFile(client: Client, { bidId, id, name, filledFrom = null }: { bidId: string; id: string; name: string; filledFrom?: string | null }): Promise<BidFileResult> {
  const extension = bidFileExtension(name)
  if (!extension) return fail(UPLOAD_FAILED)
  const table = () => client.supabase.from("workspace_bid_files")
  const { data, error } = await table()
    .insert({ id, company_id: client.companyId, bid_id: bidId, name: cleanFileName(name) || `File.${extension}`, extension, ...(filledFrom ? { filled_from: filledFrom } : {}) })
    .select(BID_FILE_COLUMNS)
    .single()
  if (!error) return { ok: true, file: data as BidFile }
  if (error.code === "23505") {
    const added = await table().select(BID_FILE_COLUMNS).eq("company_id", client.companyId).eq("bid_id", bidId).eq("id", id).maybeSingle()
    return added.data ? { ok: true, file: added.data as BidFile } : fail(UPLOAD_FAILED)
  }
  // The bid filled up, or was deleted, while the file was on its way.
  const refused = error.code === "PT422" ? BID_FULL : error.code === "23503" ? BID_GONE : null
  if (refused) await removeStoredFiles(client.supabase, [bidFilePath(client.companyId, bidId, id, extension)])
  return fail(refused ?? UPLOAD_FAILED)
}

/**
 * Puts a filled-in form on the bid in place of the copy it was opened from.
 * * When someone else saved the same form in between, both copies stay: `alone`
 *   is false and the new one gets its own name.
 * * The first filled form on a bid still at Saved moves it to Preparing.
 */
export async function keepFilledCopy(client: Client, bidId: string, { id, name: wanted, filledFrom, replaces }: FilledCopy): Promise<FilledCopyResult> {
  if (bidFileExtension(wanted) !== "pdf") return fail(COPY_UNSAVED)
  const table = () => client.supabase.from("workspace_bid_files")
  const [there, bid] = await Promise.all([
    table().select("id,name,filled_from").eq("company_id", client.companyId).eq("bid_id", bidId).not("filled_from", "is", null),
    client.supabase.from("workspace_bids").select("stage,status,outcome,version").eq("company_id", client.companyId).eq("id", bidId).maybeSingle()
  ])
  if (there.error || bid.error) return fail(COPY_UNSAVED)
  if (!bid.data) return fail(BID_GONE)
  // Asking again after a lost answer: the copy itself doesn't count as someone else's.
  const { name, alone } = placeCopy(there.data.filter((file) => file.id !== id && file.filled_from === filledFrom), wanted, replaces)
  const added = await insertBidFile(client, { bidId, id, name, filledFrom })
  if (!added.ok) return added
  if (replaces && replaces !== id) {
    const { data } = await table().delete().eq("company_id", client.companyId).eq("bid_id", bidId).eq("id", replaces).eq("filled_from", filledFrom).select("path").maybeSingle()
    if (data) await removeStoredFiles(client.supabase, [data.path as string])
  }
  const first = there.data.every((file) => file.id === id)
  const moved = first && bid.data.stage === "saved" && !bid.data.status && !bid.data.outcome
  // Only a help: if the bid changed in this very moment, it stays where the other person put it.
  const move = moved ? await client.supabase.rpc("update_workspace_bid", { p_company_id: client.companyId, p_id: bidId, p_version: bid.data.version, p_patch: { stage: "preparing" } }) : null
  return { ok: true, file: added.file, alone, moved: Boolean(move && !move.error) }
}
