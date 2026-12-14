"use server"

import { isVerifiedCustomer } from "@/lib/auth/workspace"
import { createServerAuthClient, hasSupabasePublicConfig } from "@/lib/supabase/server"
import { feedbackSchema, type FeedbackInput, type FeedbackResult } from "./feedback"

const FAILED: FeedbackResult = { ok: false, message: "That didn't send. Your words are still here, so please try again." }

/** Adds one message to the team's Feedback page in admin. Row level security ties it to the sender. */
export async function sendFeedback(input: FeedbackInput): Promise<FeedbackResult> {
  const parsed = feedbackSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message }
  if (!hasSupabasePublicConfig()) return FAILED
  try {
    const supabase = await createServerAuthClient()
    const {
      data: { user },
      error: signedOut
    } = await supabase.auth.getUser()
    if (signedOut || !isVerifiedCustomer(user)) return { ok: false, message: "Sign in again to send this." }
    const { message, page, companyId, clientId } = parsed.data
    const { error } = await supabase.from("feedback").insert({ message, page, company_id: companyId, client_id: clientId })
    // Already here: the first try arrived but its answer didn't.
    if (!error || error.code === "23505") return { ok: true }
    if (error.message.includes("feedback_rate_limited")) return { ok: false, message: "That's a lot of feedback in an hour, thank you! Please send the next one a little later." }
    console.error("feedback_failed", { code: error.code })
    return FAILED
  } catch {
    return FAILED
  }
}
