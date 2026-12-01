"use server"
import { z } from "zod"
import { VERSION_CONFLICT } from "@/lib/supabase/errors"
import { normalizeProfile, normalizeQuote, quotesClient } from "./query"
import { quotePatchSchema, quoteProfileSchema } from "./validation"
import type { ProfileResult, QuotePatch, QuoteProfileInput, QuoteResult } from "./types"

const unavailable = (message = "Your quote could not be saved. Please retry."): QuoteResult => ({
  ok: false,
  code: "unavailable",
  message
})
const signedOut = (): QuoteResult => ({
  ok: false,
  code: "unauthorized",
  message: "Your account changed or quotes are not available in this workspace. Sign in and try again."
})

export async function createQuote(companyId: string, sourceId: string | null = null): Promise<QuoteResult> {
  if (sourceId !== null && !z.uuid().safeParse(sourceId).success)
    return { ok: false, code: "invalid", message: "Invalid quote." }
  try {
    const client = await quotesClient(companyId)
    if (!client) return signedOut()
    const { data, error } = await client.supabase.rpc("create_workspace_quote", {
      p_company_id: client.companyId,
      p_source: sourceId
    })
    if (error) return unavailable("The quote could not be created. Please retry.")
    return { ok: true, quote: normalizeQuote(data) }
  } catch {
    return unavailable("The quote could not be created. Please retry.")
  }
}

export async function updateQuote(
  companyId: string,
  id: string,
  version: number,
  patch: QuotePatch
): Promise<QuoteResult> {
  const parsed = quotePatchSchema.safeParse(patch)
  if (!z.uuid().safeParse(id).success || !Number.isInteger(version) || version < 1 || !parsed.success)
    return { ok: false, code: "invalid", message: parsed.error?.issues[0]?.message || "Invalid quote." }
  try {
    const client = await quotesClient(companyId)
    if (!client) return signedOut()
    const { data, error } = await client.supabase.rpc("update_workspace_quote", {
      p_company_id: client.companyId,
      p_id: id,
      p_version: version,
      p_patch: parsed.data
    })
    if (error?.code === VERSION_CONFLICT) {
      const { data: current } = await client.supabase
        .from("workspace_quotes")
        .select("*")
        .eq("company_id", client.companyId)
        .eq("id", id)
        .maybeSingle()
      return {
        ok: false,
        code: "conflict",
        message: current
          ? "Someone else changed this quote. Your edits are kept; review the latest version and retry."
          : "This quote was deleted.",
        quote: current ? normalizeQuote(current) : undefined
      }
    }
    if (error) return unavailable()
    return { ok: true, quote: normalizeQuote(data) }
  } catch {
    return unavailable()
  }
}

export async function deleteQuote(companyId: string, id: string, version: number): Promise<QuoteResult | { ok: true; quote: null }> {
  if (!z.uuid().safeParse(id).success || !Number.isInteger(version) || version < 1)
    return { ok: false, code: "invalid", message: "Invalid quote." }
  try {
    const client = await quotesClient(companyId)
    if (!client) return signedOut()
    const { error } = await client.supabase.rpc("delete_workspace_quote", {
      p_company_id: client.companyId,
      p_id: id,
      p_version: version
    })
    if (error?.code === VERSION_CONFLICT)
      return { ok: false, code: "conflict", message: "This quote changed. Reload it before deleting." }
    return error ? unavailable("The quote could not be deleted. Please retry.") : { ok: true, quote: null }
  } catch {
    return unavailable("The quote could not be deleted. Please retry.")
  }
}

export async function saveQuoteProfile(companyId: string, profile: QuoteProfileInput): Promise<ProfileResult> {
  const parsed = quoteProfileSchema.safeParse(profile)
  if (!parsed.success) return { ok: false, code: "invalid", message: parsed.error.issues[0].message }
  try {
    const client = await quotesClient(companyId)
    if (!client) return { ok: false, code: "unauthorized", message: "Sign in again to change quote settings." }
    if (!client.owner)
      return { ok: false, code: "unauthorized", message: "Only the workspace owner can change quote settings." }
    const { data, error } = await client.supabase.rpc("save_workspace_quote_profile", {
      p_company_id: client.companyId,
      p_profile: parsed.data
    })
    if (error) return { ok: false, code: "unavailable", message: "Quote settings could not be saved. Please retry." }
    return { ok: true, profile: normalizeProfile(data) }
  } catch {
    return { ok: false, code: "unavailable", message: "Quote settings could not be saved. Please retry." }
  }
}
