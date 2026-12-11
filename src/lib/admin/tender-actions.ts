"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import { adminAction } from "@/lib/admin/guard"
import type { RefreshOutcome } from "./tenders-rules"

const noInput = z.object({})

/** Ask the database to start one tender refresh now. It refuses if one ran or was asked for in the last 10 minutes. */
export const refreshTendersNow = adminAction<typeof noInput, RefreshOutcome>("tenders.refresh", noInput, async (_input, { service }) => {
  const { data, error } = await service.rpc("admin_request_tender_refresh")
  if (error) {
    console.error("tender_refresh_request_failed", { code: error.code })
    return { result: { started: false, reason: "error" }, audit: { targetType: "tenders", outcome: "failed", summary: {} } }
  }
  const outcome = data as RefreshOutcome
  revalidatePath("/admin/tenders")
  return {
    result: outcome,
    audit: outcome.started ? { targetType: "tenders", summary: {} } : { targetType: "tenders", outcome: "failed", summary: { reason: outcome.reason } },
  }
})
