import { NextResponse, type NextRequest } from "next/server"
import { z } from "zod"
import { ACCOUNT_CACHE_HEADERS } from "@/lib/auth/session"
import { readBidFiles } from "@/lib/workspace/file-storage"
import { workspaceClient } from "@/lib/workspace/query"

export const dynamic = "force-dynamic"

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: ACCOUNT_CACHE_HEADERS })

/** The files on one bid: `?company=<id>&bid=<id>`. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const ids = z.object({ company: z.uuid(), bid: z.uuid() }).safeParse({ company: searchParams.get("company"), bid: searchParams.get("bid") })
  if (!ids.success) return json({ message: "Invalid bid." }, 400)
  try {
    const client = await workspaceClient(ids.data.company)
    if (!client) return json({ message: "Files are not available in this workspace." }, 403)
    return json({ files: await readBidFiles(client.supabase, client.companyId, ids.data.bid) })
  } catch {
    return json({ message: "Files could not be loaded. Please retry." }, 503)
  }
}
