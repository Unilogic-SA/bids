"use client"
import { useCallback, useEffect, useState } from "react"
import { onReturn } from "@/lib/on-return"
import { fetchAgain } from "@/lib/read-again"
import type { QuoteListPage, QuoteSummary } from "@/lib/quotes/types"

export type QuoteList = QuoteListPage & { lowMarginPercent: number; configured: boolean; owner: boolean }

/**
 * One page of quotes. A new search, filter or page starts empty; a refresh (asked
 * for, or on coming back to the tab) keeps the rows in view until it answers.
 */
export function useQuoteList(companyId: string, filters: { q: string; status: string; page: number }) {
  const query = new URLSearchParams({ company: companyId, q: filters.q, status: filters.status, page: String(filters.page) }).toString()
  const [turn, setTurn] = useState(0)
  const [loaded, setLoaded] = useState<{ query: string; turn: number; data: QuoteList | null; failed: boolean } | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    fetchAgain(`/api/workspace/quotes?${query}`, { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Quotes unavailable")
        const data = (await response.json()) as QuoteList
        if (!controller.signal.aborted) setLoaded({ query, turn, data, failed: false })
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoaded((previous) => ({ query, turn, data: previous?.query === query ? previous.data : null, failed: true }))
      })
    return () => controller.abort()
  }, [query, turn])
  const refresh = useCallback(() => setTurn((value) => value + 1), [])
  useEffect(() => onReturn(refresh), [refresh])
  /** Shows saved changes before the next read does. Deleted quotes are `null`. */
  const apply = useCallback((changes: Map<string, QuoteSummary | null>) => {
    setLoaded((previous) =>
      previous?.data
        ? { ...previous, data: { ...previous.data, items: previous.data.items.flatMap((item) => (changes.has(item.id) ? (changes.get(item.id) ?? []) : item)) } }
        : previous
    )
  }, [])
  const loading = loaded?.query !== query || loaded.turn !== turn
  return {
    data: loaded?.query === query ? loaded.data : null,
    loading,
    failed: !loading && loaded.failed,
    refresh,
    apply
  }
}
