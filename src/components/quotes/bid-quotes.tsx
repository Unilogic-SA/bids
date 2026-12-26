"use client"
import Link from "next/link"
import { useEffect, useState } from "react"
import { IconPlus } from "@tabler/icons-react"
import { posthog } from "@/lib/posthog"
import { toast } from "sonner"
import { SectionEmpty } from "@/components/empty-state"
import { LoadFailure } from "@/components/load-failure"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { createQuote } from "@/lib/quotes/actions"
import { formatRands } from "@/lib/quotes/pricing"
import { formatQuoteDate, isExpired, quoteLabel } from "@/lib/quotes/presentation"
import type { BidQuote } from "@/lib/quotes/types"
import { fetchAgain } from "@/lib/read-again"
import { QuoteStatusLabel } from "./quote-status"

/**
 * The Pricing section of a bid: quotes linked to it, and a button that starts
 * a quote with the buyer and tender already filled in. `navigate` must save
 * anything pending in the bid before it leaves.
 */
export function BidQuotes({
  companyId,
  bidId,
  disabled,
  prepare,
  navigate
}: {
  companyId: string
  bidId: string
  disabled: boolean
  /** Saves anything pending on the bid; false when that failed. */
  prepare: () => Promise<boolean>
  navigate: (href: string) => void
}) {
  const [quotes, setQuotes] = useState<BidQuote[] | "error" | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [creating, setCreating] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    fetchAgain(`/api/workspace/quotes?${new URLSearchParams({ company: companyId, bid: bidId })}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Quotes unavailable")
        setQuotes(((await response.json()) as { quotes: BidQuote[] }).quotes)
      })
      .catch(() => {
        if (!controller.signal.aborted) setQuotes("error")
      })
    return () => controller.abort()
  }, [companyId, bidId, attempt])
  const retry = () => {
    setQuotes(null)
    setAttempt((value) => value + 1)
  }

  const create = async () => {
    if (creating) return
    setCreating(true)
    if (!(await prepare().catch(() => false))) {
      setCreating(false)
      return void toast.error("A to-do could not be saved. Review the to-dos, then create the quote.")
    }
    const result = await createQuote(companyId, null, bidId).catch(() => ({ ok: false as const, message: "The quote could not be created. Try again." }))
    setCreating(false)
    if (!result.ok) return void toast.error(result.message)
    const created = result.quote
    posthog.capture("quote_created", { source: "bid" })
    setQuotes((current) => [{ id: created.id, number: created.number, revision: created.revision, status: created.status, issue_date: created.issue_date, valid_until: created.valid_until, total_cents: created.total_cents, version: created.version }, ...(Array.isArray(current) ? current : [])])
    navigate(`/workspace/quotes/${result.quote.id}`)
  }

  return (
    <section id="bid-pricing" className="scroll-mt-4 space-y-3 border-t pt-5" aria-labelledby="bid-pricing-heading">
      <div className="flex items-center justify-between gap-2">
        <h3 id="bid-pricing-heading" className="text-sm font-medium">Pricing</h3>
        <Button size="sm" onClick={create} disabled={disabled || creating}>
          {creating ? <Spinner data-icon="inline-start" /> : <IconPlus data-icon="inline-start" />}
          Create quote
        </Button>
      </div>
      {quotes === null ? (
        <Skeleton className="h-(--control) w-full" />
      ) : quotes === "error" ? (
        <LoadFailure onRetry={retry}>Quotes for this bid could not be loaded.</LoadFailure>
      ) : quotes.length ? (
        <ul className="divide-y rounded-md border">
          {quotes.map((quote) => (
            <li key={quote.id}>
              <Link
                href={`/workspace/quotes/${quote.id}`}
                onClick={(event) => {
                  event.preventDefault()
                  navigate(`/workspace/quotes/${quote.id}`)
                }}
                className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-2 text-xs hover:bg-muted/50"
              >
                <span className="flex items-center gap-2">
                  <span className="font-medium tabular-nums">Quote {quoteLabel(quote)}</span>
                  <QuoteStatusLabel status={quote.status} expired={isExpired(quote)} />
                </span>
                <span className="flex items-center gap-3 text-muted-foreground">
                  <span>{formatQuoteDate(quote.issue_date)}</span>
                  <span className="font-medium tabular-nums text-foreground">{formatRands(quote.total_cents)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <SectionEmpty>No quote yet. Create one with the buyer and tender already filled in.</SectionEmpty>
      )}
    </section>
  )
}
