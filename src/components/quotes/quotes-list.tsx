"use client"
import Link from "next/link"
import { useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { IconPlus, IconSearch, IconSettings } from "@tabler/icons-react"
import { toast } from "sonner"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { createQuote } from "@/lib/quotes/actions"
import { formatPercent, formatRands, formatWholeRands } from "@/lib/quotes/pricing"
import { formatQuoteDate, isExpired, quoteLabel } from "@/lib/quotes/presentation"
import { quoteExpiry, type QuoteStats } from "@/lib/quotes/stats"
import { QUOTE_STATUSES, type QuoteListPage } from "@/lib/quotes/types"
import { cn } from "@/lib/utils"
import { QuoteStatusBadge, QuoteStatusLabel } from "./quote-status"
import { QuotesHeading, QuotesShell } from "./quotes-shell"

type ListResponse = QuoteListPage & { lowMarginPercent: number; configured: boolean; owner: boolean; stats?: QuoteStats }

export function QuotesListPage() {
  return <QuotesShell next="/workspace/quotes">{(context) => <QuotesList key={context.companyId} {...context} />}</QuotesShell>
}

function QuotesList({ companyId, workspaceName, owner }: { companyId: string; workspaceName: string; owner: boolean }) {
  const router = useRouter()
  const search = useSearchParams()
  const q = (search.get("q") || "").slice(0, 200)
  const status = search.get("status") || "all"
  const page = Math.max(1, Number(search.get("page")) || 1)
  const [draft, setDraft] = useState({ q, value: q })
  const searchValue = draft.q === q ? draft.value : q
  const [result, setResult] = useState<{ key: string; data: ListResponse | null; error: boolean } | null>(null)
  const [retry, setRetry] = useState(0)
  const [creating, setCreating] = useState(false)
  const key = `${companyId}|${q}|${status}|${page}|${retry}`

  useEffect(() => {
    const controller = new AbortController()
    const params = new URLSearchParams({ company: companyId, q, status, page: String(page) })
    fetch(`/api/workspace/quotes?${params}`, { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Quotes unavailable")
        setResult({ key, data: (await response.json()) as ListResponse, error: false })
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ key, data: null, error: true })
      })
    return () => controller.abort()
  }, [companyId, q, status, page, key])

  const loading = result?.key !== key
  const data = result?.data ?? null
  const filtered = Boolean(q) || status !== "all"

  const navigate = (next: Record<string, string>) => {
    const params = new URLSearchParams(search.toString())
    for (const [name, value] of Object.entries(next)) {
      if (value) params.set(name, value)
      else params.delete(name)
    }
    if (!("page" in next)) params.delete("page")
    const query = params.toString()
    router.replace(query ? `/workspace/quotes?${query}` : "/workspace/quotes", { scroll: false })
  }

  const newQuote = async () => {
    if (creating) return
    setCreating(true)
    const created = await createQuote(companyId)
    if (created.ok) {
      router.push(`/workspace/quotes/${created.quote.id}`)
      return
    }
    setCreating(false)
    toast.error(created.message)
  }

  return (
    <>
      <QuotesHeading
        title={workspaceName}
        actions={
          <>
            <Button asChild size="sm" variant="outline" className="h-10 sm:h-8">
              <Link href="/workspace/quotes/settings">
                <IconSettings />
                Quote settings
              </Link>
            </Button>
            <Button size="sm" className="h-10 sm:h-8" onClick={newQuote} disabled={creating}>
              {creating ? <Spinner /> : <IconPlus />}
              New quote
            </Button>
          </>
        }
      />
      {data && !data.configured ? (
        <Alert>
          <AlertDescription>
            {owner
              ? "Add your business details and logo once, so every quote shows them."
              : "The workspace owner has not added the business details that appear on quotes yet."}
            {owner ? (
              <Button asChild size="sm" variant="outline" className="ml-3">
                <Link href="/workspace/quotes/settings">Add details</Link>
              </Button>
            ) : null}
          </AlertDescription>
        </Alert>
      ) : null}
      {data?.stats && (data.stats.openCount || data.stats.acceptedMonthCount || data.stats.winRate !== null) ? <QuoteStatsStrip stats={data.stats} onOpen={() => navigate({ status: "sent" })} /> : null}
      <form
        className="flex flex-wrap items-center gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          navigate({ q: searchValue.trim() })
        }}
      >
        <div className="relative w-full min-w-0 sm:w-auto sm:min-w-52 sm:flex-1 lg:max-w-72">
          <IconSearch className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchValue}
            onChange={(event) => setDraft({ q, value: event.target.value })}
            type="search"
            enterKeyHint="search"
            aria-label="Search quotes"
            aria-description="Press Enter to search"
            placeholder="Search number, client or subject"
            className="h-10 pl-8 sm:h-8"
            maxLength={200}
          />
        </div>
        <Select value={status} onValueChange={(value) => navigate({ status: value === "all" ? "" : value })}>
          <SelectTrigger className="h-10 w-full cursor-pointer sm:h-8 sm:w-40" aria-label="Filter by status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem className="cursor-pointer" value="all">
              All statuses
            </SelectItem>
            {QUOTE_STATUSES.map((value) => (
              <SelectItem className="cursor-pointer" key={value} value={value}>
                <QuoteStatusLabel status={value} />
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {filtered ? (
          <Button type="button" size="sm" variant="ghost" onClick={() => { setDraft({ q: "", value: "" }); router.replace("/workspace/quotes", { scroll: false }) }}>
            Clear filters
          </Button>
        ) : null}
      </form>
      {result?.error && !loading ? (
        <Alert>
          <AlertDescription>
            Your quotes could not be loaded.
            <Button size="sm" variant="outline" className="ml-2" onClick={() => setRetry((value) => value + 1)}>
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : loading || !data ? (
        <div className="divide-y border-y md:rounded-lg md:border" aria-busy="true">
          <span className="sr-only" role="status">Loading quotes…</span>
          {[1, 2, 3].map((value) => (
            <div key={value} className="space-y-3 px-3 py-4" aria-hidden="true">
              <Skeleton className="h-4 w-3/4 md:w-2/5" />
              <Skeleton className="h-3 w-1/2 md:w-1/4" />
            </div>
          ))}
        </div>
      ) : !data.items.length ? (
        <Empty className="items-start justify-start gap-3 px-0 py-8 text-left">
          <EmptyHeader className="max-w-md items-start">
            <EmptyTitle>{filtered ? "No matching quotes" : "No quotes yet"}</EmptyTitle>
            <EmptyDescription>
              {filtered
                ? "Adjust your search or clear the filters."
                : "Enter supplier costs, and the quote works out your selling price and margin. You can also start a quote from any bid in your workspace."}
            </EmptyDescription>
          </EmptyHeader>
          {!filtered ? (
            <EmptyContent className="flex-row items-start">
              <Button size="sm" onClick={newQuote} disabled={creating}>
                {creating ? <Spinner /> : <IconPlus />}
                New quote
              </Button>
            </EmptyContent>
          ) : null}
        </Empty>
      ) : (
        <QuotesTable data={data} onOpen={(id) => router.push(`/workspace/quotes/${id}`)} />
      )}
      {data && data.total > 50 ? (
        <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
          <span className="tabular-nums">
            {(page - 1) * 50 + 1}–{Math.min(page * 50, data.total)} of {data.total}
          </span>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => navigate({ page: String(page - 1) })}>
              Previous
            </Button>
            <Button size="sm" variant="outline" disabled={page * 50 >= data.total} onClick={() => navigate({ page: String(page + 1) })}>
              Next
            </Button>
          </div>
        </div>
      ) : null}
    </>
  )
}

function QuotesTable({ data, onOpen }: { data: ListResponse; onOpen: (id: string) => void }) {
  return (
    <div className="overflow-hidden border-y md:rounded-lg md:border">
      <Table>
        <TableHeader className="hidden md:table-header-group">
          <TableRow>
            <TableHead className="w-28">Quote</TableHead>
            <TableHead className="min-w-56">Client and subject</TableHead>
            <TableHead className="w-32">Status</TableHead>
            <TableHead className="w-28">Date</TableHead>
            <TableHead className="w-36">Valid until</TableHead>
            <TableHead className="w-36 text-right">Total</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.items.map((quote) => {
            const profit = quote.subtotal_cents - quote.cost_cents
            const margin = quote.subtotal_cents > 0 ? (profit / quote.subtotal_cents) * 100 : null
            const low = margin !== null && quote.cost_cents > 0 && margin < data.lowMarginPercent
            const expiry = quoteExpiry(quote)
            return (
              <TableRow
                key={quote.id}
                className="grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 px-1 py-3.5 md:table-row md:p-0"
                onClick={() => onOpen(quote.id)}
              >
                <TableCell className="px-0 py-0 font-mono text-xs tabular-nums md:px-3 md:py-2.5">
                  <Link
                    href={`/workspace/quotes/${quote.id}`}
                    className="rounded-sm font-medium outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    onClick={(event) => event.stopPropagation()}
                  >
                    {quoteLabel(quote)}
                  </Link>
                </TableCell>
                <TableCell className="col-span-2 row-start-2 min-w-0 whitespace-normal px-0 py-0 md:px-3 md:py-2.5">
                  <p className="text-sm font-medium leading-snug wrap-anywhere">
                    {quote.client_name || "No client yet"}
                    {quote.workspace_bid_id ? (
                      <Badge variant="outline" className="ml-2 align-middle text-[10px] font-normal">Bid</Badge>
                    ) : null}
                  </p>
                  {quote.subject ? <p className="line-clamp-1 text-xs text-muted-foreground wrap-anywhere">{quote.subject}</p> : null}
                </TableCell>
                <TableCell className="row-start-3 px-0 py-0 text-xs md:px-3 md:py-2.5">
                  <QuoteStatusBadge status={quote.status} expired={isExpired(quote)} />
                </TableCell>
                <TableCell className="hidden px-3 py-2.5 text-xs text-muted-foreground tabular-nums md:table-cell">
                  {formatQuoteDate(quote.issue_date)}
                </TableCell>
                <TableCell className="row-start-3 self-center px-0 py-0 text-right text-xs tabular-nums md:px-3 md:py-2.5 md:text-left">
                  {expiry?.tone === "warning" ? (
                    <span className="font-medium text-warning">{expiry.text}</span>
                  ) : quote.valid_until ? (
                    // The status pill already says Expired; here the date shows when.
                    <span className={expiry?.tone === "destructive" ? "text-destructive" : "text-muted-foreground"}>
                      <span className="md:hidden">Valid until </span>
                      {formatQuoteDate(quote.valid_until)}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">–</span>
                  )}
                </TableCell>
                <TableCell className="col-start-2 row-start-1 px-0 py-0 text-right tabular-nums md:px-3 md:py-2.5">
                  <span className="block text-sm font-medium">{formatRands(quote.total_cents)}</span>
                  {low ? <span className="block text-xs font-medium text-warning">Low margin {formatPercent(margin)}</span> : null}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}

/** Open pipeline, this month's wins and the win rate, above the list. */
function QuoteStatsStrip({ stats, onOpen }: { stats: QuoteStats; onOpen: () => void }) {
  const tile = "grid min-w-0 gap-0.5 rounded-lg border px-3 py-2.5"
  return (
    <dl className="grid grid-cols-2 gap-3 md:grid-cols-3">
      <div className={cn(tile, "relative transition-colors focus-within:ring-[3px] focus-within:ring-ring/50 hover:border-primary/30 hover:bg-muted/20")}>
        <dt className="text-xs text-muted-foreground">
          <button type="button" onClick={onOpen} className="cursor-pointer text-left outline-none after:absolute after:inset-0 after:content-['']">
            Open with clients
            <span className="sr-only">, show sent quotes</span>
          </button>
        </dt>
        <dd className="text-lg font-semibold tabular-nums">{formatWholeRands(stats.openCents)}</dd>
        <dd className={cn("text-xs", stats.expiringCount ? "font-medium text-warning" : "text-muted-foreground")}>
          {stats.expiringCount
            ? `${stats.expiringCount} expiring this week`
            : `${stats.openCount} ${stats.openCount === 1 ? "quote" : "quotes"} sent`}
        </dd>
      </div>
      <div className={tile}>
        <dt className="text-xs text-muted-foreground">Accepted this month</dt>
        <dd className="text-lg font-semibold tabular-nums">{formatWholeRands(stats.acceptedMonthCents)}</dd>
        <dd className="text-xs text-muted-foreground">
          {stats.acceptedMonthCount} {stats.acceptedMonthCount === 1 ? "quote" : "quotes"}
        </dd>
      </div>
      <div className={cn(tile, "col-span-2 md:col-span-1")}>
        <dt className="text-xs text-muted-foreground">Win rate</dt>
        <dd className="text-lg font-semibold tabular-nums">{stats.winRate === null ? "–" : formatPercent(stats.winRate, 0)}</dd>
        <dd className="text-xs text-muted-foreground">Accepted out of accepted and declined</dd>
      </div>
    </dl>
  )
}
