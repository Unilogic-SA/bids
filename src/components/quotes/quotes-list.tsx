"use client"
import Link from "next/link"
import { useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { IconFileInvoice, IconPlus, IconSearch, IconSettings } from "@tabler/icons-react"
import { posthog } from "@/lib/posthog"
import { toast } from "sonner"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { createQuote } from "@/lib/quotes/actions"
import { formatPercent, formatRands } from "@/lib/quotes/pricing"
import { formatQuoteDate, isExpired, quoteLabel } from "@/lib/quotes/presentation"
import { quoteExpiry } from "@/lib/quotes/expiry"
import { QUOTE_LIST_FILTERS, type QuoteListPage } from "@/lib/quotes/types"
import { fetchAgain } from "@/lib/read-again"
import { isSettingsTab, useOpenSettings } from "@/components/app-shell/settings-context"
import { QuoteStatusBadge, QuoteStatusLabel } from "./quote-status"
import { useQuoteSettingsEvent } from "./quote-settings-events"
import { PageBody } from "@/components/page-header"
import { ActionPrompt } from "@/components/action-prompt"
import { QuotesHeading, QuotesShell } from "./quotes-shell"

type ListResponse = QuoteListPage & { lowMarginPercent: number; configured: boolean; owner: boolean }

export function QuotesListPage() {
  // Keep a settings deep link (`?settings=quotes`) through sign-in, so the dialog opens afterwards.
  const settings = useSearchParams().get("settings")
  const next = settings && isSettingsTab(settings) ? `/workspace/quotes?settings=${settings}` : "/workspace/quotes"
  return <QuotesShell next={next}>{(context) => <QuotesList key={context.companyId} {...context} />}</QuotesShell>
}

function QuotesList({ companyId, owner }: { companyId: string; owner: boolean }) {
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
  const openSettings = useOpenSettings()
  // Saving quote settings can change whether business details are set up.
  useQuoteSettingsEvent("openbids:quote-profile-saved", companyId, () => setRetry((value) => value + 1))

  useEffect(() => {
    const controller = new AbortController()
    const params = new URLSearchParams({ company: companyId, q, status, page: String(page) })
    fetchAgain(`/api/workspace/quotes?${params}`, { signal: controller.signal, cache: "no-store" })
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
    const created = await createQuote(companyId).catch(() => ({ ok: false as const, message: "The quote could not be created. Try again." }))
    if (created.ok) {
      posthog.capture("quote_created", { source: "blank" })
      router.push(`/workspace/quotes/${created.quote.id}`)
      return
    }
    setCreating(false)
    toast.error(created.message)
  }

  return (
    <>
      <QuotesHeading
        title="Quotes"
        actions={
          <>
            <Button size="sm" variant="outline" onClick={(event) => openSettings("quotes", event.currentTarget)}>
              <IconSettings />
              Quote settings
            </Button>
            {/* With no quotes yet, New quote sits in the empty state instead. */}
            {data && !data.total && !filtered ? null : (
              <Button size="sm" onClick={newQuote} disabled={creating}>
                {creating ? <Spinner /> : <IconPlus />}
                New quote
              </Button>
            )}
          </>
        }
      />
      <PageBody>
      {data && !data.configured ? (
        <ActionPrompt
          title="Add your business details"
          description={
            owner
              ? "Add your details and logo once, so every quote shows them."
              : "The workspace owner has not added the business details that appear on quotes yet."
          }
          action={
            owner ? (
              <Button size="sm" onClick={(event) => openSettings("quotes", event.currentTarget)}>
                Add details
              </Button>
            ) : null
          }
        />
      ) : null}
      {!data || data.total > 0 || filtered ? (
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
            className="pl-8"
            maxLength={200}
          />
        </div>
        <Select value={status} onValueChange={(value) => navigate({ status: value === "all" ? "" : value })}>
          <SelectTrigger className="w-full cursor-pointer sm:w-40" aria-label="Filter by status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem className="cursor-pointer" value="all">
              All statuses
            </SelectItem>
            {QUOTE_LIST_FILTERS.map((value) => (
              <SelectItem className="cursor-pointer" key={value} value={value}>
                {value === "expired" ? <QuoteStatusLabel status="sent" expired /> : <QuoteStatusLabel status={value} />}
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
      ) : null}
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
        <div className="divide-y border-y bg-card md:rounded-xl md:border-0 md:ring-1 md:ring-border" aria-busy="true">
          <span className="sr-only" role="status">Loading quotes…</span>
          {[1, 2, 3].map((value) => (
            <div key={value} className="space-y-3 px-3 py-4" aria-hidden="true">
              <Skeleton className="h-4 w-3/4 md:w-2/5" />
              <Skeleton className="h-3 w-1/2 md:w-1/4" />
            </div>
          ))}
        </div>
      ) : !data.items.length ? (
        <Empty className="rounded-xl bg-card ring-1 ring-border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <IconFileInvoice />
            </EmptyMedia>
            <EmptyTitle>{filtered ? "No matching quotes" : "No quotes yet"}</EmptyTitle>
            <EmptyDescription>
              {filtered
                ? "Nothing matches this search or status."
                : "Price your first job here, or start a quote from any bid."}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            {filtered ? (
              <Button size="sm" variant="outline" onClick={() => { setDraft({ q: "", value: "" }); router.replace("/workspace/quotes", { scroll: false }) }}>
                Clear filters
              </Button>
            ) : (
              <Button size="sm" onClick={newQuote} disabled={creating}>
                {creating ? <Spinner /> : <IconPlus />}
                New quote
              </Button>
            )}
          </EmptyContent>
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
      </PageBody>
    </>
  )
}

function QuotesTable({ data, onOpen }: { data: ListResponse; onOpen: (id: string) => void }) {
  return (
    <div className="overflow-hidden border-y bg-card md:rounded-xl md:border-0 md:ring-1 md:ring-border">
      <Table>
        <TableHeader className="hidden md:table-header-group [&_th]:px-3">
          <TableRow>
            <TableHead className="w-24">Quote</TableHead>
            <TableHead className="min-w-40 lg:min-w-56">Client and subject</TableHead>
            <TableHead className="w-28">Status</TableHead>
            {/* The issue date waits for desktop width so tablets keep the total in view. */}
            <TableHead className="hidden w-28 lg:table-cell">Date</TableHead>
            <TableHead className="w-32">Valid until</TableHead>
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
                <TableCell className="hidden px-3 py-2.5 text-xs text-muted-foreground tabular-nums lg:table-cell">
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

