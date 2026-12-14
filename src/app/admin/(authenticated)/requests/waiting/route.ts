import { NextResponse } from "next/server"

import { getAdminSession } from "@/lib/admin/auth"
import { ACCOUNT_CACHE_HEADERS } from "@/lib/auth/session"
import { countNewFeedback } from "@/lib/feedback/admin"
import { countNeedingReply } from "@/lib/services/admin"
import { createServiceRoleClient } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"

/** What waits for the team, for the badges in the menu: requests without a reply, and new feedback (null when it can't be read). */
export async function GET() {
  const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: ACCOUNT_CACHE_HEADERS })
  if (!(await getAdminSession())) return reply({ message: "Your admin session has ended. Sign in again." }, 401)
  const service = createServiceRoleClient()
  const [waiting, feedback] = await Promise.all([countNeedingReply(service).catch(() => null), countNewFeedback(service).catch(() => null)])
  return waiting === null ? reply({ message: "Requests could not be counted." }, 503) : reply({ waiting, feedback })
}
