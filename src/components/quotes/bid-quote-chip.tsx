"use client"
import Link from "next/link"
import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import { IconFileInvoice } from "@tabler/icons-react"
import { useAccount } from "@/components/account/account-provider"
import { formatWholeRands } from "@/lib/quotes/pricing"
import { isExpired, quoteLabel } from "@/lib/quotes/presentation"
import { QUOTE_STATUS_LABELS, type BidQuote } from "@/lib/quotes/types"
import { cn } from "@/lib/utils"

const BidQuotesContext = createContext<Record<string, BidQuote>>({})

/**
 * The latest quote on each bid, for the chips on the board and list. Loads
 * once per `refreshKey`, and only for workspaces with quotes turned on.
 */
export function BidQuotesProvider({ refreshKey, children }: { refreshKey: string; children: ReactNode }) {
  const { account } = useAccount()
  const companyId = account.status === "signed-in" && account.workspace.quotesEnabled ? account.workspace.id : null
  const [loaded, setLoaded] = useState<{ companyId: string; quotes: Record<string, BidQuote> } | null>(null)
  useEffect(() => {
    if (!companyId) return
    const controller = new AbortController()
    fetch(`/api/workspace/quotes?${new URLSearchParams({ company: companyId, bidQuotes: "1" })}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return
        setLoaded({ companyId, quotes: ((await response.json()) as { quotes: Record<string, BidQuote> }).quotes })
      })
      // The chips are a shortcut; the bid panel still lists the quotes.
      .catch(() => {})
    return () => controller.abort()
  }, [companyId, refreshKey])
  const quotes = loaded && loaded.companyId === companyId ? loaded.quotes : {}
  return <BidQuotesContext.Provider value={quotes}>{children}</BidQuotesContext.Provider>
}

/** The bid's latest quote, from the nearest BidQuotesProvider. */
export function useBidQuote(bidId: string | null | undefined): BidQuote | null {
  const quotes = useContext(BidQuotesContext)
  return bidId ? quotes[bidId] ?? null : null
}

// Same hues as the quote status pill (quote-status.tsx).
const DOT = { draft: "bg-muted-foreground", sent: "bg-info", accepted: "bg-success", declined: "bg-destructive", expired: "bg-destructive" } as const

/** "R12 500", or "R1,25m" once it no longer fits a card footer. */
function shortRands(cents: number) {
  if (Math.abs(cents) < 100_000_000) return formatWholeRands(cents)
  return `R${(cents / 100_000_000).toFixed(2).replace(/\.?0+$/, "").replace(".", ",")}m`
}

/** The bid's latest quote: status dot and total, linking to the quote. */
export function BidQuoteChip({ bidId, className }: { bidId: string; className?: string }) {
  const quote = useContext(BidQuotesContext)[bidId]
  if (!quote) return null
  const expired = isExpired(quote)
  const state = expired ? "Expired" : QUOTE_STATUS_LABELS[quote.status]
  return (
    <Link
      href={`/workspace/quotes/${quote.id}`}
      data-workspace-control
      onClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
      title={`Quote ${quoteLabel(quote)} · ${state}`}
      className={cn(
        "inline-flex h-6 min-w-0 items-center gap-1.5 rounded-md border px-1.5 text-xs text-muted-foreground transition-colors hover:border-primary/30 hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
        className
      )}
    >
      <IconFileInvoice aria-hidden="true" className="size-3.5 shrink-0" />
      <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", DOT[expired ? "expired" : quote.status])} />
      <span className="font-medium tabular-nums text-foreground">{shortRands(quote.total_cents)}</span>
      <span className="sr-only">
        , quote {quoteLabel(quote)}, {state}
      </span>
    </Link>
  )
}
