import { NextResponse } from "next/server"

import { getAdminSession } from "@/lib/admin/auth"
import { ACCOUNT_CACHE_HEADERS } from "@/lib/auth/session"
import { countNeedingReply } from "@/lib/services/admin"
import { createServiceRoleClient } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"

/** How many requests wait for a reply: one number, for the badge in the menu. */
export async function GET() {
  const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: ACCOUNT_CACHE_HEADERS })
  if (!(await getAdminSession())) return reply({ message: "Your admin session has ended. Sign in again." }, 401)
  const waiting = await countNeedingReply(createServiceRoleClient()).catch(() => null)
  return waiting === null ? reply({ message: "Requests could not be counted." }, 503) : reply({ waiting })
}
