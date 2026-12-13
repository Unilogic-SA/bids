import { NextResponse } from "next/server"

import { ACCOUNT_CACHE_HEADERS } from "@/lib/auth/session"
import { createServerAuthClient, hasSupabasePublicConfig } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"

/** The signed-in person's own service requests, latest activity first (RLS keeps it to theirs). */
export async function GET() {
  const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: ACCOUNT_CACHE_HEADERS })
  const unavailable = { message: "Your services could not be loaded. Please retry." }
  if (!hasSupabasePublicConfig()) return reply(unavailable, 503)
  try {
    const { data, error } = await (await createServerAuthClient()).rpc("list_my_service_requests")
    if (error?.code === "42501") return reply({ message: "Sign in to see your services." }, 401)
    if (error) {
      console.warn("service_list_failed", { code: error.code })
      return reply(unavailable, 503)
    }
    return reply({ requests: data ?? [] })
  } catch {
    return reply(unavailable, 503)
  }
}
