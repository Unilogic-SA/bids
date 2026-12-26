"use client"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { IconArrowRight, IconCopy, IconDownload, IconTrash, IconVersions } from "@tabler/icons-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { TableCell } from "@/components/ui/table"
import { STATUS_ITEM, StatusButton } from "@/components/workspace/status-menu"
import { BarButton, ListBody, ListHead, ListRow, ListTable, RowMenuButton, SelectAllHead, SelectCell, SelectionBar } from "@/components/workspace/table-view"
import { useRowSelection, type RowSelection } from "@/components/workspace/use-row-selection"
import { quoteExpiry } from "@/lib/quotes/expiry"
import { formatQuoteDate, isExpired, quoteLabel } from "@/lib/quotes/presentation"
import { formatPercent, formatRands } from "@/lib/quotes/pricing"
import type { QuoteSummary } from "@/lib/quotes/types"
import { quoteLook } from "./quote-status"
import { QuoteStatusMenu } from "./quote-status-menu"
import { useQuoteChanges, type QuoteChangesState } from "./use-quote-changes"
import type { QuoteList } from "./use-quote-list"

export type QuoteColumns = { date: boolean; valid: boolean }

/** The quotes on this page: tick rows, or change a status in place. */
export function QuotesTable({
  companyId,
  data,
  columns,
  onSaved,
  onChanged
}: {
  companyId: string
  data: QuoteList
  columns: QuoteColumns
  onSaved: (changes: Map<string, QuoteSummary | null>) => void
  onChanged: () => void
}) {
  const router = useRouter()
  const selection = useRowSelection(data.items.map((quote) => quote.id))
  const selected = data.items.filter((quote) => selection.has(quote.id))
  const changes = useQuoteChanges({ companyId, selection, onSaved, onChanged })
  return (
    <div className={selected.length ? "pb-24" : undefined}>
      <ListTable
        head={
          <>
            <SelectAllHead selection={selection} label="Select all quotes on this page" disabled={changes.working !== null} />
            <ListHead className="xl:w-29">Quote</ListHead>
            <ListHead className="min-w-40 lg:w-2/5 lg:min-w-56 xl:w-auto">Client and subject</ListHead>
            <ListHead className="xl:w-36">Status</ListHead>
            {/* The issue date waits for desktop width so tablets keep the total in view. */}
            {columns.date ? <ListHead className="hidden lg:table-cell xl:w-32">Date</ListHead> : null}
            {columns.valid ? <ListHead className="xl:w-36">Valid until</ListHead> : null}
            <ListHead className="text-right xl:w-40">Total</ListHead>
            <ListHead className="w-12">
              <span className="sr-only">Actions</span>
            </ListHead>
          </>
        }
      >
        <ListBody>
          {data.items.map((quote) => (
            <QuoteRow key={quote.id} quote={quote} lowMarginPercent={data.lowMarginPercent} columns={columns} selection={selection} changes={changes} onOpen={() => router.push(`/workspace/quotes/${quote.id}`)} />
          ))}
        </ListBody>
      </ListTable>
      {selected.length ? <QuotesBar quotes={selected} selection={selection} changes={changes} /> : null}
      {changes.dialog}
    </div>
  )
}

function QuoteRow({
  quote,
  lowMarginPercent,
  columns,
  selection,
  changes,
  onOpen
}: {
  quote: QuoteSummary
  lowMarginPercent: number
  columns: QuoteColumns
  selection: RowSelection
  changes: QuoteChangesState
  onOpen: () => void
}) {
  const name = `quote ${quoteLabel(quote)}`
  const busy = changes.working !== null
  const profit = quote.subtotal_cents - quote.cost_cents
  const margin = quote.subtotal_cents > 0 ? (profit / quote.subtotal_cents) * 100 : null
  const low = margin !== null && quote.cost_cents > 0 && margin < lowMarginPercent
  const expiry = quoteExpiry(quote)
  return (
    <ListRow selected={selection.has(quote.id)} className="grid-cols-[1.5rem_minmax(0,1fr)_auto_auto] gap-x-2 gap-y-1" onOpen={onOpen}>
      <SelectCell className="row-span-3" selection={selection} id={quote.id} name={name} disabled={busy} />
      <TableCell className="col-start-2 row-start-1 self-center px-0 py-0 font-mono text-xs tabular-nums md:px-3 md:py-2.5">
        <Link
          data-workspace-open
          href={`/workspace/quotes/${quote.id}`}
          className="rounded-sm font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          {quoteLabel(quote)}
        </Link>
      </TableCell>
      <TableCell className="col-span-3 col-start-2 row-start-2 min-w-0 whitespace-normal px-0 py-0 md:px-3 md:py-2.5">
        <p className="text-sm font-medium leading-snug wrap-anywhere">
          <span className="underline-offset-4 group-hover/row:underline">{quote.client_name || "No client yet"}</span>
          {quote.workspace_bid_id ? (
            <Badge variant="outline" className="ml-2 align-middle">Bid</Badge>
          ) : null}
        </p>
        {quote.subject ? <p className="line-clamp-1 text-xs text-muted-foreground wrap-anywhere">{quote.subject}</p> : null}
      </TableCell>
      <TableCell className="col-start-2 row-start-3 px-0 py-1 md:px-3 md:py-2.5">
        <QuoteStatusMenu
          current={quote.status}
          onPick={(status) => changes.setStatus([quote], status, false)}
          trigger={<StatusButton look={quoteLook(quote.status, isExpired(quote))} disabled={busy} aria-label={`Change status for ${name}`} />}
        />
      </TableCell>
      {columns.date ? (
        <TableCell className="hidden px-3 py-2.5 text-xs tabular-nums lg:table-cell">{formatQuoteDate(quote.issue_date)}</TableCell>
      ) : null}
      {columns.valid ? (
        <TableCell className="col-start-3 row-start-3 self-center px-0 py-0 text-right text-xs tabular-nums md:px-3 md:py-2.5 md:text-left">
          {expiry?.tone === "warning" ? (
            <span className="font-medium text-warning">{expiry.text}</span>
          ) : quote.valid_until ? (
            // The status pill already says Expired; here the date shows when.
            <span className={expiry?.tone === "destructive" ? "text-destructive" : undefined}>
              <span className="md:hidden">Valid until </span>
              {formatQuoteDate(quote.valid_until)}
            </span>
          ) : (
            <span className="text-muted-foreground max-md:hidden">–</span>
          )}
        </TableCell>
      ) : null}
      <TableCell className="col-span-2 col-start-3 row-start-1 px-0 py-0 text-right tabular-nums md:px-3 md:py-2.5">
        <span className="block text-sm font-medium">{formatRands(quote.total_cents)}</span>
        {low ? <span className="block text-xs font-medium text-warning">Low margin {formatPercent(margin)}</span> : null}
      </TableCell>
      <TableCell className="col-start-4 row-start-3 flex items-center justify-end px-0 py-0 md:table-cell md:px-3 md:py-2.5">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <RowMenuButton name={name} disabled={busy} busy={changes.working?.ids.has(quote.id) && !selection.has(quote.id)} />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem className={STATUS_ITEM} onSelect={onOpen}>
              <IconArrowRight />
              Open quote
            </DropdownMenuItem>
            <DropdownMenuItem className={STATUS_ITEM} onSelect={() => changes.download([quote], false)}>
              <IconDownload />
              Download PDF
            </DropdownMenuItem>
            <DropdownMenuItem className={STATUS_ITEM} onSelect={() => changes.copy(quote, "revision")}>
              <IconVersions />
              New revision
            </DropdownMenuItem>
            <DropdownMenuItem className={STATUS_ITEM} onSelect={() => changes.copy(quote, "duplicate")}>
              <IconCopy />
              Duplicate as a new quote
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {/* What the client received stays: only drafts can be deleted. */}
            <DropdownMenuItem className={STATUS_ITEM} variant="destructive" disabled={quote.status !== "draft"} onSelect={() => changes.remove([quote], false)}>
              <IconTrash />
              Delete quote
            </DropdownMenuItem>
            {quote.status !== "draft" ? <DropdownMenuLabel className="pt-0 text-xs font-normal text-muted-foreground">Move back to draft to delete.</DropdownMenuLabel> : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </ListRow>
  )
}

/** What can be done to every ticked quote: change its status, download it or delete it. */
function QuotesBar({ quotes, selection, changes }: { quotes: QuoteSummary[]; selection: RowSelection; changes: QuoteChangesState }) {
  const shared = quotes.every((quote) => quote.status === quotes[0].status) ? quotes[0].status : null
  return (
    <SelectionBar
      selection={selection}
      count={quotes.length}
      label="Change the selected quotes"
      working={changes.working?.label ?? null}
      failure={changes.failure}
    >
      <QuoteStatusMenu
        current={shared}
        align="center"
        onPick={(status) => changes.setStatus(quotes, status, true)}
        trigger={
          <Button type="button" size="sm" variant="ghost">
            Status
          </Button>
        }
      />
      <BarButton icon={<IconDownload data-icon="inline-start" />} onClick={() => changes.download(quotes, true)}>
        {quotes.length === 1 ? "Download PDF" : "Download PDFs"}
      </BarButton>
      <BarButton icon={<IconTrash data-icon="inline-start" />} onClick={() => changes.remove(quotes, true)}>
        Delete
      </BarButton>
    </SelectionBar>
  )
}
