"use client"
import Link from "next/link"
import { useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { IconPlus, IconSettings } from "@tabler/icons-react"
import { posthog } from "@/lib/posthog"
import { toast } from "sonner"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Spinner } from "@/components/ui/spinner"
import { TableCell } from "@/components/ui/table"
import { createQuote } from "@/lib/quotes/actions"
import { formatPercent, formatRands } from "@/lib/quotes/pricing"
import { formatQuoteDate, isExpired, quoteLabel } from "@/lib/quotes/presentation"
import { quoteExpiry } from "@/lib/quotes/expiry"
import { QUOTE_LIST_FILTERS } from "@/lib/quotes/types"
import { isSettingsTab, useOpenSettings } from "@/components/app-shell/settings-context"
import { QuoteStatusBadge, QuoteStatusLabel } from "./quote-status"
import { useQuoteSettingsEvent } from "./quote-settings-events"
import { PageBody } from "@/components/page-header"
import { ActionPrompt } from "@/components/action-prompt"
import { FilterButton, ListBody, ListFooter, ListHead, ListRow, ListTable, TableSearch, TableToolbar, useTableView, ViewMenu } from "@/components/workspace/table-view"
import { WorkspaceRowsSkeleton } from "@/components/workspace/workspace-skeleton"
import { QuotesHeading, QuotesShell } from "./quotes-shell"
import { useQuoteList, type QuoteList } from "./use-quote-list"

const PAGE_SIZE = 50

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
  const [creating, setCreating] = useState(false)
  const [view, setView] = useTableView<QuoteColumns>("quotes", { date: true, valid: true })
  const openSettings = useOpenSettings()
  const { data, loading, failed, refresh } = useQuoteList(companyId, { q, status, page })
  // Saving quote settings can change whether business details are set up.
  useQuoteSettingsEvent("openbids:quote-profile-saved", companyId, refresh)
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

  // Deleting or filtering can leave a page past the end; show the last one instead.
  const lastPage = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : page
  useEffect(() => {
    if (page <= lastPage) return
    const params = new URLSearchParams(window.location.search)
    params.set("page", String(lastPage))
    router.replace(`/workspace/quotes?${params}`, { scroll: false })
  }, [page, lastPage, router])

  const clearFilters = () => {
    setDraft({ q: "", value: "" })
    navigate({ q: "", status: "" })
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
        <TableToolbar
          onSubmit={(event) => {
            event.preventDefault()
            navigate({ q: searchValue.trim() })
          }}
        >
          <TableSearch
            label="Search quotes"
            placeholder="Search number, client or subject"
            aria-description="Press Enter to search"
            value={searchValue}
            onChange={(event) => setDraft({ q, value: event.target.value })}
          />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <FilterButton active={status === "all" ? 0 : 1} />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-48">
              <DropdownMenuLabel>Status</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={status} onValueChange={(value) => navigate({ status: value === "all" ? "" : value })}>
                <DropdownMenuRadioItem value="all" className="pointer-coarse:min-h-10">All statuses</DropdownMenuRadioItem>
                {QUOTE_LIST_FILTERS.map((value) => (
                  <DropdownMenuRadioItem key={value} value={value} className="pointer-coarse:min-h-10">
                    {value === "expired" ? <QuoteStatusLabel status="sent" expired /> : <QuoteStatusLabel status={value} />}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          <ViewMenu
            columns={[
              // Narrower screens have no room for the issue date.
              { id: "date", label: "Date", shown: view.date, className: "max-lg:hidden" },
              { id: "valid", label: "Valid until", shown: view.valid }
            ]}
            onColumn={(id, shown) => setView({ [id]: shown })}
          />
          {filtered ? (
            <Button type="button" variant="ghost" onClick={clearFilters}>
              Clear filters
            </Button>
          ) : null}
        </TableToolbar>
      ) : null}
      {failed ? (
        <Alert>
          <AlertDescription>
            Your quotes could not be loaded.
            <Button size="sm" variant="outline" className="ml-2" onClick={refresh}>
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}
      {!data || page > lastPage ? (
        failed ? null : <WorkspaceRowsSkeleton label="Loading quotes" />
      ) : !data.items.length ? (
        <Empty className="items-start justify-start gap-3 px-0 py-8 text-left">
          <EmptyHeader className="max-w-md items-start">
            <EmptyTitle>{filtered ? "No matching quotes" : "No quotes yet"}</EmptyTitle>
            <EmptyDescription>
              {filtered ? "Adjust your search or clear the filters." : "Price your first job here, or start a quote from any bid."}
            </EmptyDescription>
          </EmptyHeader>
          {filtered ? (
            <Button size="sm" variant="outline" onClick={clearFilters}>
              Clear filters
            </Button>
          ) : (
            <Button size="sm" onClick={newQuote} disabled={creating}>
              {creating ? <Spinner /> : <IconPlus />}
              New quote
            </Button>
          )}
        </Empty>
      ) : (
        <QuotesTable data={data} columns={view} onOpen={(id) => router.push(`/workspace/quotes/${id}`)} />
      )}
      {data && data.items.length ? (
        <ListFooter one="quote" total={data.total} page={page} shown={data.items.length} loading={loading} onRefresh={refresh} onPage={(next) => navigate({ page: String(next) })} />
      ) : null}
      </PageBody>
    </>
  )
}

type QuoteColumns = { date: boolean; valid: boolean }

function QuotesTable({ data, columns, onOpen }: { data: QuoteList; columns: QuoteColumns; onOpen: (id: string) => void }) {
  return (
    <ListTable
      head={
        <>
          <ListHead className="w-24">Quote</ListHead>
          <ListHead className="min-w-40 lg:min-w-56">Client and subject</ListHead>
          <ListHead className="w-28">Status</ListHead>
          {/* The issue date waits for desktop width so tablets keep the total in view. */}
          {columns.date ? <ListHead className="hidden w-28 lg:table-cell">Date</ListHead> : null}
          {columns.valid ? <ListHead className="w-32">Valid until</ListHead> : null}
          <ListHead className="w-36 text-right">Total</ListHead>
        </>
      }
    >
      <ListBody>
        {data.items.map((quote) => {
          const profit = quote.subtotal_cents - quote.cost_cents
          const margin = quote.subtotal_cents > 0 ? (profit / quote.subtotal_cents) * 100 : null
          const low = margin !== null && quote.cost_cents > 0 && margin < data.lowMarginPercent
          const expiry = quoteExpiry(quote)
          return (
            <ListRow key={quote.id} selected={false} className="grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1" onOpen={() => onOpen(quote.id)}>
              <TableCell className="px-0 py-0 font-mono text-xs tabular-nums md:px-3 md:py-2.5">
                <Link
                  data-workspace-open
                  href={`/workspace/quotes/${quote.id}`}
                  className="rounded-sm font-medium outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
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
              {columns.date ? (
                <TableCell className="hidden px-3 py-2.5 text-xs text-muted-foreground tabular-nums lg:table-cell">{formatQuoteDate(quote.issue_date)}</TableCell>
              ) : null}
              {columns.valid ? (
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
              ) : null}
              <TableCell className="col-start-2 row-start-1 px-0 py-0 text-right tabular-nums md:px-3 md:py-2.5">
                <span className="block text-sm font-medium">{formatRands(quote.total_cents)}</span>
                {low ? <span className="block text-xs font-medium text-warning">Low margin {formatPercent(margin)}</span> : null}
              </TableCell>
            </ListRow>
          )
        })}
      </ListBody>
    </ListTable>
  )
}

