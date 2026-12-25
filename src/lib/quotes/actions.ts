"use server"
import { z } from "zod"
import { VERSION_CONFLICT } from "@/lib/supabase/errors"
import { summarizeQuote } from "./bulk"
import { tidyBidSubject } from "./presentation"
import { normalizeProfile, normalizeQuote, quotesClient, type QuotesClient } from "./query"
import { quoteClientSchema, quotePatchSchema, quoteProfileSchema, quoteRefsSchema } from "./validation"
import { QUOTE_STATUSES, type ProfileResult, type QuoteChange, type QuoteChanges, type QuoteClient, type QuotePatch, type QuoteProfileInput, type QuoteResult, type QuoteStatus } from "./types"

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

/** A new quote: blank, a copy of `sourceId`, or started from the bid `bidId`. */
export async function createQuote(companyId: string, sourceId: string | null = null, bidId: string | null = null): Promise<QuoteResult> {
  if ((sourceId !== null && !z.uuid().safeParse(sourceId).success) || (bidId !== null && !z.uuid().safeParse(bidId).success))
    return { ok: false, code: "invalid", message: "Invalid quote." }
  try {
    const client = await quotesClient(companyId)
    if (!client) return signedOut()
    const { data, error } = await client.supabase.rpc("create_workspace_quote", {
      p_company_id: client.companyId,
      p_source: sourceId,
      p_bid: bidId
    })
    if (error) return unavailable("The quote could not be created. Please retry.")
    const quote = normalizeQuote(data)
    // Tenders often arrive in capitals; the board shows them in sentence case.
    const subject = bidId && !sourceId ? tidyBidSubject(quote.subject) : quote.subject
    if (subject !== quote.subject) {
      const tidied = await client.supabase.rpc("update_workspace_quote", {
        p_company_id: client.companyId,
        p_id: quote.id,
        p_version: quote.version,
        p_patch: { subject }
      })
      if (!tidied.error && tidied.data) return { ok: true, quote: normalizeQuote(tidied.data) }
    }
    return { ok: true, quote }
  } catch {
    return unavailable("The quote could not be created. Please retry.")
  }
}

/** A new revision of `sourceId`: same number, next revision, a draft dated today. */
export async function reviseQuote(companyId: string, sourceId: string): Promise<QuoteResult> {
  if (!z.uuid().safeParse(sourceId).success) return { ok: false, code: "invalid", message: "Invalid quote." }
  try {
    const client = await quotesClient(companyId)
    if (!client) return signedOut()
    const { data, error } = await client.supabase.rpc("revise_workspace_quote", { p_company_id: client.companyId, p_source: sourceId })
    if (error?.code === VERSION_CONFLICT)
      return { ok: false, code: "conflict", message: "Someone else just revised this quote. Reload it and try again." }
    if (error) return unavailable("The revision could not be created. Please retry.")
    return { ok: true, quote: normalizeQuote(data) }
  } catch {
    return unavailable("The revision could not be created. Please retry.")
  }
}

/** Saves one quote at the version that was read. The database checks membership, the version and the lock. */
async function savePatch(client: QuotesClient, id: string, version: number, patch: QuotePatch): Promise<QuoteResult> {
  const { data, error } = await client.supabase.rpc("update_workspace_quote", {
    p_company_id: client.companyId,
    p_id: id,
    p_version: version,
    p_patch: patch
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
  if (error && /locked/i.test(error.message))
    return { ok: false, code: "invalid", message: "This quote has been sent, so it is locked. Create a revision, or move it back to draft." }
  if (error) return unavailable()
  return { ok: true, quote: normalizeQuote(data) }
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
    return await savePatch(client, id, version, parsed.data)
  } catch {
    return unavailable()
  }
}

type DeleteResult = QuoteResult | { ok: true; quote: null }

/** Deletes one draft at the version that was read. */
async function drop(client: QuotesClient, id: string, version: number): Promise<DeleteResult> {
  const { error } = await client.supabase.rpc("delete_workspace_quote", {
    p_company_id: client.companyId,
    p_id: id,
    p_version: version
  })
  if (error?.code === VERSION_CONFLICT)
    return { ok: false, code: "conflict", message: "This quote changed. Reload it before deleting." }
  if (error && /locked/i.test(error.message))
    return { ok: false, code: "invalid", message: "Move this quote back to draft before deleting it." }
  return error ? unavailable("The quote could not be deleted. Please retry.") : { ok: true, quote: null }
}

export async function deleteQuote(companyId: string, id: string, version: number): Promise<DeleteResult> {
  if (!z.uuid().safeParse(id).success || !Number.isInteger(version) || version < 1)
    return { ok: false, code: "invalid", message: "Invalid quote." }
  try {
    const client = await quotesClient(companyId)
    if (!client) return signedOut()
    return await drop(client, id, version)
  } catch {
    return unavailable("The quote could not be deleted. Please retry.")
  }
}

/** One change to several quotes, each saved on its own, so one that fails doesn't hold back the rest. */
async function changeEach(companyId: string, refs: unknown, change: (client: QuotesClient, id: string, version: number) => Promise<DeleteResult>): Promise<QuoteChanges> {
  const parsed = quoteRefsSchema.safeParse(refs)
  if (!parsed.success) return { ok: false, message: "Those quotes can’t be changed together." }
  try {
    const client = await quotesClient(companyId)
    if (!client) return { ok: false, message: "Your account changed or quotes are not available in this workspace. Sign in and try again." }
    const changes = await Promise.all(
      parsed.data.map(async ({ id, version }): Promise<QuoteChange> => {
        const result = await change(client, id, version).catch(() => unavailable("Try again."))
        if (result.ok) return { id, ok: true, quote: result.quote && summarizeQuote(result.quote) }
        // The editor's own message talks about a draft; here nothing was being written.
        return { id, ok: false, message: result.code === "conflict" ? "Someone else just changed it, so check it and try again." : result.message }
      })
    )
    return { ok: true, changes }
  } catch {
    return { ok: false, message: "Try again." }
  }
}

/** Gives several quotes a status. */
export async function updateQuoteStatuses(companyId: string, refs: { id: string; version: number }[], status: QuoteStatus): Promise<QuoteChanges> {
  if (!QUOTE_STATUSES.includes(status)) return { ok: false, message: "Choose a status from the list." }
  return changeEach(companyId, refs, (client, id, version) => savePatch(client, id, version, { status }))
}

/** Deletes several quotes. Ones that aren't drafts are refused by the database and stay. */
export async function deleteQuotes(companyId: string, refs: { id: string; version: number }[]): Promise<QuoteChanges> {
  return changeEach(companyId, refs, drop)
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

export type ClientResult = { ok: true; client: QuoteClient } | { ok: false; message: string }

/** Save a client by name; saving the same name again updates it. */
export async function saveQuoteClient(companyId: string, input: Omit<QuoteClient, "id">): Promise<ClientResult> {
  const parsed = quoteClientSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message }
  try {
    const client = await quotesClient(companyId)
    if (!client) return { ok: false, message: "Sign in again to save clients." }
    const { data, error } = await client.supabase.rpc("save_workspace_quote_client", {
      p_company_id: client.companyId,
      p_name: parsed.data.name,
      p_email: parsed.data.email,
      p_address: parsed.data.address
    })
    if (error) return { ok: false, message: /limit/i.test(error.message) ? "This workspace has 1 000 saved clients. Remove some first." : "The client could not be saved. Please retry." }
    const row = data as QuoteClient
    return { ok: true, client: { id: row.id, name: row.name, email: row.email, address: row.address } }
  } catch {
    return { ok: false, message: "The client could not be saved. Please retry." }
  }
}

export async function deleteQuoteClient(companyId: string, id: string): Promise<{ ok: boolean; message?: string }> {
  if (!z.uuid().safeParse(id).success) return { ok: false, message: "Invalid client." }
  try {
    const client = await quotesClient(companyId)
    if (!client) return { ok: false, message: "Sign in again to remove clients." }
    const { error } = await client.supabase.from("workspace_quote_clients").delete().eq("company_id", client.companyId).eq("id", id)
    return error ? { ok: false, message: "The client could not be removed. Please retry." } : { ok: true }
  } catch {
    return { ok: false, message: "The client could not be removed. Please retry." }
  }
}
