import { NextResponse, type NextRequest } from "next/server"
import { z } from "zod"
import { ACCOUNT_CACHE_HEADERS } from "@/lib/auth/session"
import { readFillIn } from "@/lib/fill-in/read"
import { workspaceClient } from "@/lib/workspace/query"

export const dynamic = "force-dynamic"

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: ACCOUNT_CACHE_HEADERS })

/** What the Fill in screen opens: `?company=<id>&bid=<id>` with `&document=<id>` for a tender's form or `&file=<id>` for a filled copy. */
export async function GET(request: NextRequest) {
  const params = Object.fromEntries(request.nextUrl.searchParams)
  const asked = z.object({ company: z.uuid(), bid: z.uuid(), document: z.uuid().optional(), file: z.uuid().optional() }).safeParse(params)
  if (!asked.success || !(asked.data.document || asked.data.file)) return json({ message: "Invalid document." }, 400)
  try {
    const client = await workspaceClient(asked.data.company)
    if (!client) return json({ message: "Files are not available in this workspace." }, 403)
    const found = await readFillIn(client.supabase, client.companyId, asked.data.bid, asked.data)
    return found ? json(found) : json({ message: "This document isn’t available." }, 404)
  } catch {
    return json({ message: "This document could not be loaded. Try again." }, 503)
  }
}
