/* eslint-disable @typescript-eslint/no-unused-vars */
import { saveQuote } from "@/harness"
import { summarizeQuote } from "./bulk"
import type { ProfileResult, QuoteChanges, QuoteClient, QuotePatch, QuoteProfileInput, QuoteResult, QuoteStatus } from "./types"
const no = { ok: false as const, code: "unavailable" as const, message: "harness" }
export const createQuote = async (_c: string, _s: string | null = null, _b: string | null = null): Promise<QuoteResult> => no
export const reviseQuote = async (_c: string, _s: string): Promise<QuoteResult> => no
export const updateQuote = async (_c: string, id: string, version: number, patch: QuotePatch): Promise<QuoteResult> => saveQuote(id, version, patch)
export const deleteQuote = async (_c: string, _i: string, _v: number): Promise<QuoteResult | { ok: true; quote: null }> => no
export async function updateQuoteStatuses(_c: string, refs: { id: string; version: number }[], status: QuoteStatus): Promise<QuoteChanges> {
  const changes = []
  for (const { id, version } of refs) {
    const result = await saveQuote(id, version, { status })
    changes.push(result.ok ? { id, ok: true as const, quote: summarizeQuote(result.quote) } : { id, ok: false as const, message: result.message })
  }
  return { ok: true, changes }
}
export const deleteQuotes = async (_c: string, _r: { id: string; version: number }[]): Promise<QuoteChanges> => ({ ok: false, message: "harness" })
export const saveQuoteProfile = async (_c: string, _p: QuoteProfileInput): Promise<ProfileResult> => no
export type ClientResult = { ok: true; client: QuoteClient } | { ok: false; message: string }
export const saveQuoteClient = async (_c: string, _i: Omit<QuoteClient, "id">): Promise<ClientResult> => ({ ok: false, message: "harness" })
export const deleteQuoteClient = async (_c: string, _i: string): Promise<{ ok: boolean; message?: string }> => ({ ok: false })
