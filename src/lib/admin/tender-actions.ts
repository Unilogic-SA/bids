"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import { adminAction, type ServiceClient } from "@/lib/admin/guard"
import { buildTenderPath } from "@/lib/tenders/format"
import { correctTenderInput, hideTenderInput, unhideTenderInput } from "./tender-corrections"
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

type Correction = { ocid: string; hidden: boolean; province: string | null; industry: string | null; reason: string; actor: string }

async function currentOverride(service: ServiceClient, ocid: string) {
  const { data } = await service.from("tender_overrides").select("hidden_at,province,industry").eq("ocid", ocid).maybeSingle()
  return (data ?? { hidden_at: null, province: null, industry: null }) as { hidden_at: string | null; province: string | null; industry: string | null }
}

async function applyCorrection(service: ServiceClient, change: Correction) {
  const { data, error } = await service.rpc("admin_set_tender_override", {
    p_ocid: change.ocid,
    p_hidden: change.hidden,
    p_province: change.province,
    p_industry: change.industry,
    p_reason: change.reason,
    p_actor: change.actor,
  })
  if (error) {
    console.error("tender_override_failed", { code: error.code })
    return { ok: false as const, message: error.code === "P0002" ? "That tender isn't in the catalogue." : "The change wasn't saved. Try again." }
  }
  for (const path of [buildTenderPath(change.ocid), "/tenders", "/sitemap.xml", `/admin/tenders/${encodeURIComponent(change.ocid)}`]) revalidatePath(path)
  return { ok: true as const, changed: Boolean((data as { changed?: boolean } | null)?.changed) }
}

/** Take a wrong notice off every public page. Workspaces that saved it keep it. */
export const hideTender = adminAction("tender.hide", hideTenderInput, async ({ ocid, reason }, { service, session }) => {
  const now = await currentOverride(service, ocid)
  const result = await applyCorrection(service, { ocid, hidden: true, province: now.province, industry: now.industry, reason, actor: session.user.id })
  return { result, audit: { targetType: "tender", targetId: ocid, outcome: result.ok ? "ok" : "failed", summary: reason ? { reason } : {} } }
})

export const unhideTender = adminAction("tender.unhide", unhideTenderInput, async ({ ocid }, { service, session }) => {
  const now = await currentOverride(service, ocid)
  const result = await applyCorrection(service, { ocid, hidden: false, province: now.province, industry: now.industry, reason: "", actor: session.user.id })
  return { result, audit: { targetType: "tender", targetId: ocid, outcome: result.ok ? "ok" : "failed", summary: {} } }
})

/** Fix the province or industry. Empty means "use what the source says". */
export const correctTender = adminAction("tender.correct", correctTenderInput, async ({ ocid, province, industry, reason }, { service, session }) => {
  const now = await currentOverride(service, ocid)
  const result = await applyCorrection(service, { ocid, hidden: Boolean(now.hidden_at), province, industry, reason, actor: session.user.id })
  return {
    result,
    audit: { targetType: "tender", targetId: ocid, outcome: result.ok ? "ok" : "failed", summary: { province, industry, ...(reason ? { reason } : {}) } },
  }
})
