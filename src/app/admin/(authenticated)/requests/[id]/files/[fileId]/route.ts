import { NextResponse, type NextRequest } from "next/server"
import { z } from "zod"

import { getAdminSession } from "@/lib/admin/auth"
import { writeAdminAuditEvent } from "@/lib/admin/guard"
import { ACCOUNT_CACHE_HEADERS } from "@/lib/auth/session"
import { fileLink } from "@/lib/services/space"
import { createServiceRoleClient } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"

/** Opens a file from a conversation through a link that works for a minute, and logs it. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string; fileId: string }> }) {
  const missing = (text = "This file isn't available.", status = 404) => new NextResponse(text, { status, headers: ACCOUNT_CACHE_HEADERS })
  const session = await getAdminSession()
  if (!session) return missing("Your admin session has ended. Sign in again.", 401)
  const ids = z.object({ id: z.uuid(), fileId: z.uuid() }).safeParse(await params)
  if (!ids.success) return missing()
  const use = request.nextUrl.searchParams.get("as")
  const service = createServiceRoleClient()
  const link = await fileLink(service, ids.data.id, ids.data.fileId, Boolean(use)).catch(() => null)
  if (!link) return missing()
  // The small picture in the chat isn't someone opening the file.
  if (use !== "thumb")
    await writeAdminAuditEvent(service, session, "service_request.file_open", { targetType: "service_request", targetId: ids.data.id, summary: { fileId: ids.data.fileId } })
  return NextResponse.redirect(link, { status: 302, headers: ACCOUNT_CACHE_HEADERS })
}
