"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import { adminAction } from "@/lib/admin/guard"
import { NOTICE_KINDS, NOTICE_LIMIT, noticeLink } from "./notice"

const input = z
  .object({
    enabled: z.boolean(),
    kind: z.enum(NOTICE_KINDS),
    message: z.string().trim().min(1, "Write the message first.").max(NOTICE_LIMIT, `Keep the message under ${NOTICE_LIMIT} characters.`),
    link: z
      .string()
      .trim()
      .refine((value) => !value || noticeLink(value), "Start the link with / for a page here, or https://"),
  })
  .strict()
type Result = { ok: true } | { ok: false; message: string }

/** Saves the notice at the top of the site. Visitors see it on their next page load. */
export const saveNotice = adminAction<typeof input, Result>("notice.save", input, async ({ enabled, kind, message, link }, { service }) => {
  const { error } = await service.from("site_notice").upsert({ id: true, enabled, kind, message, link: link || null, updated_at: new Date().toISOString() })
  const audit = { targetType: "site_notice", targetId: "notice", summary: { enabled, kind, message, link: link || null } }
  if (error) return { result: { ok: false, message: "That didn't save. Please try again." }, audit: { ...audit, outcome: "failed" as const } }
  revalidatePath("/admin/notice")
  return { result: { ok: true }, audit }
})
