import "server-only"
import { BID_FILE_COLUMNS, BID_FILE_LIMIT, BID_FILES_BUCKET, type BidFile } from "./files"
import type { ListedDocument } from "@/lib/tenders/types"
import type { workspaceClient } from "./query"

type Client = NonNullable<Awaited<ReturnType<typeof workspaceClient>>>["supabase"]

/** Long enough to read a big PDF, which the browser fetches in parts. */
const VIEW_SECONDS = 300
const SAVE_SECONDS = 60

/** A bid's files, newest first. */
export async function readBidFiles(client: Client, companyId: string, bidId: string): Promise<BidFile[]> {
  const { data, error } = await client
    .from("workspace_bid_files")
    .select(BID_FILE_COLUMNS)
    .eq("company_id", companyId)
    .eq("bid_id", bidId)
    .order("created_at", { ascending: false })
    .order("id")
    .limit(BID_FILE_LIMIT)
  if (error) throw new Error("Files could not be loaded")
  return (data || []) as BidFile[]
}

const DOCUMENT_COLUMNS = "id,document_index,document_title,document_url,document_source,file_name,file_extension,file_size_text,date_published"

/** The documents of the bid's tender, in the buyer's order. Public, but read only for a bid this workspace has. */
export async function readTenderDocuments(client: Client, companyId: string, bidId: string): Promise<ListedDocument[]> {
  const bid = await client.from("workspace_bids").select("tender_ocid").eq("company_id", companyId).eq("id", bidId).maybeSingle()
  if (bid.error) throw new Error("Documents could not be loaded")
  if (!bid.data) return []
  const { data, error } = await client.from("tender_documents").select(DOCUMENT_COLUMNS).eq("tender_ocid", bid.data.tender_ocid).order("document_index").limit(100)
  if (error) throw new Error("Documents could not be loaded")
  return (data || []) as ListedDocument[]
}

/** A short-lived link to one file: shown in the page, or saved under its name. Null when it isn't there to see. */
export async function bidFileLink(client: Client, companyId: string, id: string, view: boolean): Promise<string | null> {
  const { data } = await client.from("workspace_bid_files").select("path,name").eq("company_id", companyId).eq("id", id).maybeSingle()
  if (!data) return null
  const signed = await client.storage.from(BID_FILES_BUCKET).createSignedUrl(data.path as string, view ? VIEW_SECONDS : SAVE_SECONDS)
  if (!signed.data) return null
  const link = new URL(signed.data.signedUrl)
  // Set here because the library encodes its own `download` option twice, which garbles names like "Verklaring van beëdiging".
  if (!view) link.searchParams.set("download", data.name as string)
  return link.href
}

/** Never throws: what is left behind is found again by removeUnusedFiles. */
export async function removeStoredFiles(client: Client, paths: string[]) {
  try {
    const { error } = await client.storage.from(BID_FILES_BUCKET).remove(paths)
    if (!error) return true
    console.error("bid_file_remove_failed", { message: error.name })
  } catch {
    console.error("bid_file_remove_failed", { message: "error" })
  }
  return false
}

/** Deletes stored files whose bid was deleted, or that were never added. True when it removed any. Never throws. */
export async function removeUnusedFiles(client: Client, companyId: string) {
  try {
    const { data, error } = await client.rpc("list_unused_bid_files", { p_company_id: companyId })
    if (error) {
      console.error("bid_file_unused_failed", { code: error.code })
      return false
    }
    const paths = (data || []) as string[]
    return paths.length > 0 && (await removeStoredFiles(client, paths))
  } catch {
    return false
  }
}
