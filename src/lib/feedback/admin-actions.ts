"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import { adminAction } from "@/lib/admin/guard"

const input = z.object({ id: z.uuid(), done: z.boolean() })
type Result = { ok: true } | { ok: false; message: string }

/** Moves feedback between New and Done. */
export const setFeedbackDone = adminAction<typeof input, Result>("feedback.done", input, async ({ id, done }, { service }) => {
  const { data, error } = await service
    .from("feedback")
    .update({ done_at: done ? new Date().toISOString() : null })
    .eq("id", id)
    .select("id")
  const audit = { targetType: "feedback", targetId: id, summary: { done } }
  if (error) return { result: { ok: false, message: "That didn't work. Please try again." }, audit: { ...audit, outcome: "failed" as const } }
  if (!data.length) return { result: { ok: false, message: "That feedback is no longer here." }, audit: null }
  revalidatePath("/admin/feedback")
  return { result: { ok: true }, audit }
})
