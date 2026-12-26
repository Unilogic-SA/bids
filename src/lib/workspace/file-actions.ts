"use server"
import { z } from "zod"
import {
  BID_FILE_COLUMNS,
  BID_FILE_LIMIT,
  BID_FILE_NAME_LIMIT,
  BID_FILES_BUCKET,
  bidFileExtension,
  bidFilePath,
  bidFileProblem,
  bidFileType,
  cleanFileName,
  type BidFile
} from "./files"
import { removeStoredFiles, removeUnusedFiles } from "./file-storage"
import { workspaceClient } from "./query"

const idSchema = z.uuid()
type Failure = { ok: false; message: string }
export type BidFileResult = { ok: true; file: BidFile } | Failure
export type BidFileTicket = { ok: true; url: string; type: string } | Failure

const fail = (message: string): Failure => ({ ok: false, message })
const CHANGED_ACCOUNT = "Your account changed. Sign in and try again."
const BID_GONE = "This bid is no longer available."
const FILE_GONE = "Someone else deleted this file."
const UPLOAD_FAILED = "Didn’t upload. Try again."
const UNSAVED = "Your change could not be saved. Try again."
/** Answers of check_bid_file_room, in the words people see. */
const ROOM: Record<string, string> = {
  gone: BID_GONE,
  bid: `A bid can hold ${BID_FILE_LIMIT} files. Delete one to add another.`,
  workspace: "Your workspace has used its 250 MB for files. Delete some you no longer need.",
  service: "Files can’t be added right now because OpenBids is short on space. Please tell us through Feedback."
}

/**
 * A one-time address the browser uploads straight to, so files never pass
 * through the Worker. Storage checks the person, the type and the size again.
 */
export async function requestBidFileUpload(companyId: string, bidId: string, file: { id: string; name: string; size: number }): Promise<BidFileTicket> {
  const parsed = z.object({ bidId: idSchema, id: idSchema, name: z.string().min(1).max(1000), size: z.number().int().min(0) }).safeParse({ bidId, ...file })
  if (!parsed.success) return fail(UPLOAD_FAILED)
  const problem = bidFileProblem(parsed.data)
  if (problem) return fail(problem)
  try {
    const client = await workspaceClient(companyId)
    if (!client) return fail(CHANGED_ACCOUNT)
    const checkRoom = () => client.supabase.rpc("check_bid_file_room", { p_company_id: client.companyId, p_bid_id: bidId, p_size: file.size })
    let room = await checkRoom()
    // Stored files nothing points to count too, so clear those before saying it's full.
    if (room.data === "workspace" && (await removeUnusedFiles(client.supabase, client.companyId))) room = await checkRoom()
    if (room.error) return fail(UPLOAD_FAILED)
    if (room.data !== "ok") return fail(ROOM[room.data as string] ?? UPLOAD_FAILED)
    const extension = bidFileExtension(file.name)!
    const { data, error } = await client.supabase.storage.from(BID_FILES_BUCKET).createSignedUploadUrl(bidFilePath(client.companyId, bidId, file.id, extension))
    if (error || !data) {
      console.error("bid_file_upload_url_failed", { message: error?.name ?? "no_data" })
      return fail(UPLOAD_FAILED)
    }
    return { ok: true, url: data.signedUrl, type: bidFileType(extension) }
  } catch {
    return fail(UPLOAD_FAILED)
  }
}

/** Puts an uploaded file on the bid. Adding the same one again answers with the first. */
export async function addBidFile(companyId: string, bidId: string, id: string, name: string): Promise<BidFileResult> {
  const extension = typeof name === "string" ? bidFileExtension(name) : null
  if (!extension || !idSchema.safeParse(bidId).success || !idSchema.safeParse(id).success) return fail(UPLOAD_FAILED)
  try {
    const client = await workspaceClient(companyId)
    if (!client) return fail(CHANGED_ACCOUNT)
    const table = () => client.supabase.from("workspace_bid_files")
    const { data, error } = await table()
      .insert({ id, company_id: client.companyId, bid_id: bidId, name: cleanFileName(name) || `File.${extension}`, extension })
      .select(BID_FILE_COLUMNS)
      .single()
    if (!error) return { ok: true, file: data as BidFile }
    if (error.code === "23505") {
      const added = await table().select(BID_FILE_COLUMNS).eq("company_id", client.companyId).eq("bid_id", bidId).eq("id", id).maybeSingle()
      return added.data ? { ok: true, file: added.data as BidFile } : fail(UPLOAD_FAILED)
    }
    // The bid filled up, or was deleted, while the file was on its way.
    const refused = error.code === "PT422" ? ROOM.bid : error.code === "23503" ? BID_GONE : null
    if (refused) await removeStoredFiles(client.supabase, [bidFilePath(client.companyId, bidId, id, extension)])
    return fail(refused ?? UPLOAD_FAILED)
  } catch {
    return fail(UPLOAD_FAILED)
  }
}

/** Renames a file. Its ending stays, because it decides how the file opens. */
export async function renameBidFile(companyId: string, id: string, name: string): Promise<BidFileResult> {
  const cleaned = typeof name === "string" ? cleanFileName(name) : ""
  if (!idSchema.safeParse(id).success || !cleaned) return fail(`Enter a name of up to ${BID_FILE_NAME_LIMIT} characters.`)
  try {
    const client = await workspaceClient(companyId)
    if (!client) return fail(CHANGED_ACCOUNT)
    const table = () => client.supabase.from("workspace_bid_files")
    const current = await table().select("extension").eq("company_id", client.companyId).eq("id", id).maybeSingle()
    if (current.error) return fail(UNSAVED)
    if (!current.data) return fail(FILE_GONE)
    if (bidFileExtension(cleaned) !== current.data.extension) return fail(`Keep .${current.data.extension} at the end of the name.`)
    const { data, error } = await table().update({ name: cleaned }).eq("company_id", client.companyId).eq("id", id).select(BID_FILE_COLUMNS).maybeSingle()
    if (error) return fail(UNSAVED)
    return data ? { ok: true, file: data as BidFile } : fail(FILE_GONE)
  } catch {
    return fail(UNSAVED)
  }
}

/** Deletes a file for the whole workspace. One already gone counts as deleted. */
export async function removeBidFile(companyId: string, id: string): Promise<{ ok: true } | Failure> {
  if (!idSchema.safeParse(id).success) return fail(UNSAVED)
  try {
    const client = await workspaceClient(companyId)
    if (!client) return fail(CHANGED_ACCOUNT)
    const { data, error } = await client.supabase.from("workspace_bid_files").delete().eq("company_id", client.companyId).eq("id", id).select("path").maybeSingle()
    if (error) return fail("The file could not be deleted. Try again.")
    // The row decides whether the file exists, so it goes first.
    if (data) await removeStoredFiles(client.supabase, [data.path as string])
    return { ok: true }
  } catch {
    return fail("The file could not be deleted. Try again.")
  }
}
