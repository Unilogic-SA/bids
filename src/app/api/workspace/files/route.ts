import { NextResponse, type NextRequest } from "next/server"
import { z } from "zod"
import { ACCOUNT_CACHE_HEADERS } from "@/lib/auth/session"
import { readBidFiles, readTenderDocuments } from "@/lib/workspace/file-storage"
import { workspaceClient } from "@/lib/workspace/query"

export const dynamic = "force-dynamic"

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: ACCOUNT_CACHE_HEADERS })

/** The files on one bid, and its tender's own documents: `?company=<id>&bid=<id>`. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const ids = z.object({ company: z.uuid(), bid: z.uuid() }).safeParse({ company: searchParams.get("company"), bid: searchParams.get("bid") })
  if (!ids.success) return json({ message: "Invalid bid." }, 400)
  try {
    const client = await workspaceClient(ids.data.company)
    if (!client) return json({ message: "Files are not available in this workspace." }, 403)
    const [files, documents] = await Promise.all([
      readBidFiles(client.supabase, client.companyId, ids.data.bid),
      readTenderDocuments(client.supabase, client.companyId, ids.data.bid)
    ])
    return json({ files, documents })
  } catch {
    return json({ message: "Files could not be loaded. Try again." }, 503)
  }
}
