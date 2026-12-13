import { NextResponse, type NextRequest } from "next/server"
import { z } from "zod"

import { ACCOUNT_CACHE_HEADERS } from "@/lib/auth/session"
import { createUpload, emailOtherSide, messageFiles, messageInput, moment, readThread, uploadInput } from "@/lib/services/space"
import { createServerAuthClient, hasSupabasePublicConfig } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"

type Context = { params: Promise<{ id: string }> }
const MAX_BODY = 32768
const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: ACCOUNT_CACHE_HEADERS })

const LOAD_FAILED = { message: "This conversation could not be loaded. Please retry." }
const NOT_FOUND = { message: "This request isn't available on your account." }
const SIGNED_OUT = { message: "Your session has ended. Sign in again." }

/** The customer's space: the whole thing, what's new (`after`), or older messages (`before`). */
export async function GET(request: NextRequest, { params }: Context) {
  const id = z.uuid().safeParse((await params).id)
  if (!id.success) return reply(NOT_FOUND, 404)
  const range = z
    .object({ after: moment.nullable(), before: moment.nullable() })
    .safeParse({ after: request.nextUrl.searchParams.get("after"), before: request.nextUrl.searchParams.get("before") })
  if (!range.success) return reply({ message: "Invalid request." }, 400)
  if (!hasSupabasePublicConfig()) return reply(LOAD_FAILED, 503)
  try {
    const thread = await readThread(await createServerAuthClient(), id.data, range.data)
    return thread ? reply(thread) : reply(NOT_FOUND, 404)
  } catch (error) {
    if (error instanceof Error && error.message.endsWith("42501")) return reply(SIGNED_OUT, 401)
    console.warn("service_thread_failed", { message: error instanceof Error ? error.message : "unknown" })
    return reply(LOAD_FAILED, 503)
  }
}

const change = z.discriminatedUnion("type", [
  messageInput.extend({ type: z.literal("message") }),
  uploadInput.extend({ type: z.literal("upload") }),
  z.object({ type: z.literal("answer"), quoteId: z.uuid(), accept: z.boolean() }),
  z.object({ type: z.literal("read") }),
  /** The sender is still here and hasn't had an answer: let the team know by email, if they haven't seen it. */
  z.object({ type: z.literal("nudge") }),
])

const SEND_FAILED = "Your message could not be sent. Please try again."

export async function POST(request: NextRequest, { params }: Context) {
  if (request.headers.get("origin") !== request.nextUrl.origin) return reply({ message: "Request not permitted." }, 403)
  const id = z.uuid().safeParse((await params).id)
  if (!id.success) return reply(NOT_FOUND, 404)
  let input: z.infer<typeof change>
  try {
    const text = await request.text()
    if (text.length > MAX_BODY) return reply({ message: "That message is too long." }, 413)
    const parsed = change.safeParse(JSON.parse(text))
    if (!parsed.success) return reply({ message: parsed.error.issues[0]?.message || "Check your message and try again." }, 400)
    input = parsed.data
  } catch {
    return reply({ message: "Check your message and try again." }, 400)
  }
  if (!hasSupabasePublicConfig()) return reply({ message: SEND_FAILED }, 503)

  try {
    const client = await createServerAuthClient()
    const requestId = id.data

    if (input.type === "message") {
      const { data, error } = await client.rpc("send_service_message", {
        p_request_id: requestId,
        p_client_id: input.clientId,
        p_body: input.body,
        p_files: messageFiles(input.files),
      })
      if (error) {
        if (error.message.includes("service_message_rate_limited")) return reply({ message: "That's a lot of messages at once. Wait a minute and try again." }, 429)
        if (error.message.includes("row-level security")) return reply({ message: "Messages are closed for this request." }, 403)
        if (error.code === "42501") return reply(SIGNED_OUT, 401)
        console.warn("service_message_failed", { code: error.code })
        return reply({ message: SEND_FAILED }, error.code === "P0001" ? 400 : 503)
      }
      emailOtherSide("team", requestId, data)
      return reply({ message: data })
    }

    if (input.type === "upload") {
      const ticket = await createUpload(client, requestId, input)
      return reply(ticket, ticket.ok ? 200 : 400)
    }

    if (input.type === "answer") {
      // The database allows this once, on the customer's own open quote, and moves the request on.
      const { data, error } = await client
        .from("service_quotes")
        .update({ status: input.accept ? "accepted" : "declined" })
        .eq("id", input.quoteId)
        .eq("request_id", requestId)
        .eq("status", "sent")
        .select("id")
      if (error) {
        console.warn("service_quote_answer_failed", { code: error.code })
        return reply({ message: "Your answer could not be saved. Please try again." }, 503)
      }
      if (!data.length) return reply({ message: "This quote has already been answered or replaced." }, 409)
      emailOtherSide("team", requestId, { id: `${input.quoteId}/answer`, kind: "quote" })
      return reply({ ok: true })
    }

    if (input.type === "nudge") {
      // Only someone who can see the request can cause the email about it.
      const { data } = await client.from("service_requests").select("id").eq("id", requestId).maybeSingle()
      if (data) emailOtherSide("team", requestId)
      return reply({ ok: true })
    }

    const { error } = await client.from("service_requests").update({ customer_read_at: new Date().toISOString() }).eq("id", requestId)
    return error ? reply({ message: "Could not be saved." }, 503) : reply({ ok: true })
  } catch {
    return reply({ message: SEND_FAILED }, 503)
  }
}
