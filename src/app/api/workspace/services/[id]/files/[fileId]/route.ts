import { NextResponse, type NextRequest } from "next/server"
import { z } from "zod"

import { ACCOUNT_CACHE_HEADERS } from "@/lib/auth/session"
import { fileLink } from "@/lib/services/space"
import { createServerAuthClient, hasSupabasePublicConfig } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"

/** One of the customer's own files, through a link that works for a minute: `?as=view` shows it, otherwise it downloads. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string; fileId: string }> }) {
  const ids = z.object({ id: z.uuid(), fileId: z.uuid() }).safeParse(await params)
  const missing = () => new NextResponse("This file isn’t available. Go back to your request and try again.", { status: 404, headers: ACCOUNT_CACHE_HEADERS })
  if (!ids.success || !hasSupabasePublicConfig()) return missing()
  try {
    const link = await fileLink(await createServerAuthClient(), ids.data.id, ids.data.fileId, request.nextUrl.searchParams.has("as"))
    return link ? NextResponse.redirect(link, { status: 302, headers: ACCOUNT_CACHE_HEADERS }) : missing()
  } catch {
    return missing()
  }
}
