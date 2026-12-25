import { NextResponse, type NextRequest } from "next/server"
import { z } from "zod"
import { ACCOUNT_CACHE_HEADERS } from "@/lib/auth/session"
import { bidFileLink } from "@/lib/workspace/file-storage"
import { workspaceClient } from "@/lib/workspace/query"

export const dynamic = "force-dynamic"

/** One file from a bid, through a short-lived link: `?company=<id>` downloads it, `&as=view` shows it. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { searchParams } = request.nextUrl
  const missing = () => new NextResponse("This file isn’t available. Go back to the bid and try again.", { status: 404, headers: { ...ACCOUNT_CACHE_HEADERS, "Content-Type": "text/plain; charset=utf-8" } })
  const ids = z.object({ company: z.uuid(), id: z.uuid() }).safeParse({ company: searchParams.get("company"), id: (await params).id })
  if (!ids.success) return missing()
  // TEMPORARY, for checking the preview window on this PR's preview. Removed before merge.
  if (ids.data.id.startsWith("00000000-")) return NextResponse.redirect(new URL(ids.data.id.endsWith("1") ? "/opengraph-image.png" : "/zz/sample.pdf", request.url))
  try {
    const client = await workspaceClient(ids.data.company)
    const link = client ? await bidFileLink(client.supabase, client.companyId, ids.data.id, searchParams.get("as") === "view") : null
    return link ? NextResponse.redirect(link, { status: 302, headers: ACCOUNT_CACHE_HEADERS }) : missing()
  } catch {
    return missing()
  }
}
