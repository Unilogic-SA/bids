import "server-only"
import { BID_FILE_COLUMNS, type BidFile } from "@/lib/workspace/files"
import type { workspaceClient } from "@/lib/workspace/query"
import { canFillIn, filledName, type FillInDocument } from "./copies"

type Client = NonNullable<Awaited<ReturnType<typeof workspaceClient>>>["supabase"]
export const FILL_IN_DOCUMENT_COLUMNS = "id,document_title,document_url,file_name,file_extension"

/** What the Fill in screen opens. A copy already on the bid comes before the buyer's own file. */
export type FillIn = {
  documentId: string
  /** What a new copy is called. */
  name: string
  copy: Pick<BidFile, "id" | "name"> | null
  /** The buyer's file. Null once it is off the notice. */
  documentUrl: string | null
}

export async function readFillIn(client: Client, companyId: string, bidId: string, asked: { document?: string; file?: string }): Promise<FillIn | null> {
  const files = client.from("workspace_bid_files").select(BID_FILE_COLUMNS).eq("company_id", companyId).eq("bid_id", bidId)
  if (asked.file) {
    const { data, error } = await files.eq("id", asked.file).not("filled_from", "is", null).maybeSingle()
    if (error) throw new Error("File could not be loaded")
    const file = data as BidFile | null
    return file && { documentId: file.filled_from!, name: file.name, copy: { id: file.id, name: file.name }, documentUrl: null }
  }
  const [bid, document, copies] = await Promise.all([
    client.from("workspace_bids").select("tender_ocid").eq("company_id", companyId).eq("id", bidId).maybeSingle(),
    client.from("tender_documents").select(`tender_ocid,${FILL_IN_DOCUMENT_COLUMNS}`).eq("id", asked.document!).maybeSingle(),
    files.eq("filled_from", asked.document!).order("created_at", { ascending: false }).limit(1)
  ])
  if (bid.error || document.error || copies.error) throw new Error("Document could not be loaded")
  if (!bid.data) return null
  const copy = (copies.data as BidFile[])[0] ?? null
  const form = document.data as (FillInDocument & { tender_ocid: string }) | null
  // The bid must be for the tender the document belongs to.
  const usable = form && form.tender_ocid === bid.data.tender_ocid && canFillIn(form) ? form : null
  if (!usable && !copy) return null
  return {
    documentId: asked.document!,
    name: usable ? filledName(usable) : copy!.name,
    copy: copy && { id: copy.id, name: copy.name },
    documentUrl: usable?.document_url ?? null
  }
}
