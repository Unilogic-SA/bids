import { NextResponse, type NextRequest } from "next/server"
import { z } from "zod"

import { getAdminSession } from "@/lib/admin/auth"
import { ACCOUNT_CACHE_HEADERS } from "@/lib/auth/session"
import { moment, readThread } from "@/lib/services/space"
import { createServiceRoleClient } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"

const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: ACCOUNT_CACHE_HEADERS })

/** The team's copy of a conversation: what's new (`after`) or older messages (`before`). */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getAdminSession())) return reply({ message: "Your admin session has ended. Sign in again." }, 401)
  const id = z.uuid().safeParse((await params).id)
  const range = z
    .object({ after: moment.nullable(), before: moment.nullable() })
    .safeParse({ after: request.nextUrl.searchParams.get("after"), before: request.nextUrl.searchParams.get("before") })
  if (!id.success || !range.success) return reply({ message: "Invalid request." }, 400)
  try {
    const thread = await readThread(createServiceRoleClient(), id.data, range.data)
    return thread ? reply(thread) : reply({ message: "That request could not be found." }, 404)
  } catch (error) {
    console.error("service_thread_failed", { message: error instanceof Error ? error.message : "unknown" })
    return reply({ message: "This conversation could not be loaded. Please retry." }, 503)
  }
}
