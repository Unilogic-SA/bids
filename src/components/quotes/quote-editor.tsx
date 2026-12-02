"use client"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  IconArrowLeft,
  IconClipboardText,
  IconCopy,
  IconDots,
  IconDownload,
  IconEye,
  IconPencil,
  IconTrash,
  IconVersions
} from "@tabler/icons-react"
import { toast } from "sonner"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { createQuote, deleteQuote, reviseQuote, updateQuote } from "@/lib/quotes/actions"
import { canonicalLine, sameValue } from "@/lib/quotes/lines"
import { customerQuote } from "@/lib/quotes/pdf"
import { formatPercent, formatRands, isLowMargin, parsePercent, priceLine, quoteTotals } from "@/lib/quotes/pricing"
import { formatQuoteDate, isExpired, quoteBreakdown, quoteFileName, quoteLabel } from "@/lib/quotes/presentation"
import {
  QUOTE_STATUSES,
  type Quote,
  type QuoteBidLink,
  type QuoteClient,
  type QuotePatch,
  type QuoteProfile,
  type QuoteRevision
} from "@/lib/quotes/types"
import { cn } from "@/lib/utils"
import { BidLink, ClientPicker, PasteLines, TargetTotal } from "./quote-editor-parts"
import { QuoteLines } from "./quote-lines"
import { QuotePreview } from "./quote-preview"
import { QuoteStatusLabel } from "./quote-status"
import { QuotesShell } from "./quotes-shell"
import { WorkspaceSections } from "./workspace-sections"

const EDITABLE = ["status", "issue_date", "valid_until", "subject", "client_name", "client_email", "client_address", "notes", "vat_rate", "lines", "workspace_bid_id"] as const
type Editable = (typeof EDITABLE)[number]
type SaveState = "saved" | "pending" | "saving" | "error" | "conflict"

/**
 * The fields that differ. Lines are compared in one canonical shape: the
 * database returns jsonb keys in its own order, and comparing raw JSON once
 * made the editor re-save the same quote forever (1 Dec 2026).
 */
function diff(saved: Quote, draft: Quote): QuotePatch {
  const patch: Record<string, unknown> = {}
  for (const key of EDITABLE) {
    const before = key === "lines" ? saved.lines.map(canonicalLine) : saved[key]
    const after = key === "lines" ? draft.lines.map(canonicalLine) : draft[key]
    if (!sameValue(before, after)) patch[key] = after
  }
  return patch as QuotePatch
}

type Loaded = { quote: Quote; profile: QuoteProfile; clients: QuoteClient[]; revisions: QuoteRevision[]; bid: QuoteBidLink | null }

export function QuoteEditorPage({ id }: { id: string }) {
  return <QuotesShell next={`/workspace/quotes/${id}`}>{(context) => <QuoteLoader key={`${context.companyId}:${id}`} id={id} {...context} />}</QuotesShell>
}

function QuoteLoader({ id, companyId }: { id: string; companyId: string; workspaceName: string; owner: boolean }) {
  const [state, setState] = useState<Loaded | "missing" | "error" | null>(null)
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    fetch(`/api/workspace/quotes?${new URLSearchParams({ company: companyId, quote: id })}`, { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        if (response.status === 404) return setState("missing")
        if (!response.ok) throw new Error("Quote unavailable")
        setState((await response.json()) as Loaded)
      })
      .catch(() => {
        if (!controller.signal.aborted) setState("error")
      })
    return () => controller.abort()
  }, [companyId, id, retry])

  if (state === null)
    return (
      <div className="space-y-5" aria-busy="true">
        <span className="sr-only" role="status">Loading quote…</span>
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <Skeleton className="h-96 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    )
  if (state === "missing" || state === "error")
    return (
      <Alert>
        <AlertDescription>
          {state === "missing" ? "This quote was not found. It may have been deleted." : "This quote could not be loaded."}
          {state === "error" ? (
            <Button size="sm" variant="outline" className="ml-2" onClick={() => { setState(null); setRetry((value) => value + 1) }}>
              Retry
            </Button>
          ) : (
            <Button asChild size="sm" variant="outline" className="ml-2">
              <Link href="/workspace/quotes">Back to quotes</Link>
            </Button>
          )}
        </AlertDescription>
      </Alert>
    )
  return <QuoteEditor companyId={companyId} initial={state.quote} profile={state.profile} initialClients={state.clients} revisions={state.revisions} initialBid={state.bid} />
}

function QuoteEditor({
  companyId,
  initial,
  profile,
  initialClients,
  revisions,
  initialBid
}: {
  companyId: string
  initial: Quote
  profile: QuoteProfile
  initialClients: QuoteClient[]
  revisions: QuoteRevision[]
  initialBid: QuoteBidLink | null
}) {
  const router = useRouter()
  const [clients, setClients] = useState(initialClients)
  const [bid, setBid] = useState(initialBid)
  const [saved, setSaved] = useState(initial)
  const [draft, setDraft] = useState(initial)
  const [saveState, setSaveState] = useState<SaveState>("saved")
  const [conflict, setConflict] = useState<Quote | null>(null)
  const [preview, setPreview] = useState(false)
  const [busy, setBusy] = useState<"pdf" | "duplicate" | "revise" | "delete" | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const inFlight = useRef<Promise<boolean> | null>(null)
  const stuck = useRef(false)
  const [settled, setSettled] = useState(0)
  const latest = useRef({ saved, draft })
  useEffect(() => {
    latest.current = { saved, draft }
  }, [saved, draft])

  const rules = profile
  const totals = useMemo(() => quoteTotals(draft.lines, draft.vat_rate), [draft.lines, draft.vat_rate])
  const lowLines = draft.lines.filter((line) => isLowMargin(line, profile.low_margin_percent)).length
  const customer = useMemo(() => customerQuote(draft, profile), [draft, profile])
  const dirty = Object.keys(diff(saved, draft)).length > 0

  // One save at a time. Resolves true when the server accepted the patch.
  const save = useCallback(async (): Promise<boolean> => {
    if (inFlight.current) return inFlight.current
    const { saved: base, draft: current } = latest.current
    const patch = diff(base, current)
    if (!Object.keys(patch).length) {
      setSaveState("saved")
      return true
    }
    const run = (async () => {
      setSaveState("saving")
      try {
        const result = await updateQuote(companyId, base.id, base.version, patch)
        if (result.ok) {
          latest.current = { saved: result.quote, draft: latest.current.draft }
          setSaved(result.quote)
          const remaining = diff(result.quote, latest.current.draft)
          // A save that leaves the same patch behind made no progress; stop
          // instead of saving again forever.
          if (sameValue(remaining, patch)) {
            stuck.current = true
            setSaveState("error")
            return false
          }
          setSaveState(Object.keys(remaining).length ? "pending" : "saved")
          return true
        }
        if (result.code === "conflict") {
          setConflict(result.quote ?? null)
          setSaveState("conflict")
          return false
        }
        setSaveState("error")
        if (result.code === "invalid") toast.error(result.message)
        return false
      } catch {
        setSaveState("error")
        return false
      } finally {
        inFlight.current = null
        // Edits made during this save need their own save, even when the
        // state did not change from "pending".
        setSettled((value) => value + 1)
      }
    })()
    inFlight.current = run
    return run
  }, [companyId])

  // Saves until nothing is left to send; false when a save fails.
  const flush = useCallback(async () => {
    for (let attempt = 0; attempt < 5; attempt++) {
      if (inFlight.current) await inFlight.current
      const { saved: base, draft: current } = latest.current
      if (!Object.keys(diff(base, current)).length) return true
      if (!(await save())) return false
    }
    return false
  }, [save])

  // Autosave shortly after the last change; one save at a time.
  useEffect(() => {
    if (!dirty || saveState === "conflict" || saveState === "saving" || (saveState === "error" && stuck.current)) return
    const timer = setTimeout(() => void save(), saveState === "error" ? 5000 : 700)
    return () => clearTimeout(timer)
  }, [draft, dirty, saveState, settled, save])

  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [dirty])

  const change = <K extends Editable>(key: K, value: Quote[K]) => {
    stuck.current = false
    setDraft((current) => ({ ...current, [key]: value }))
    setSaveState((current) => (current === "conflict" ? current : "pending"))
  }

  const resolveConflict = (keepMine: boolean) => {
    if (!conflict) {
      router.push("/workspace/quotes")
      return
    }
    setSaved(conflict)
    if (!keepMine) setDraft(conflict)
    latest.current = { saved: conflict, draft: keepMine ? latest.current.draft : conflict }
    setConflict(null)
    setSaveState(keepMine ? "pending" : "saved")
  }

  const downloadPdf = async () => {
    if (busy) return
    setBusy("pdf")
    try {
      const { renderQuotePdf } = await import("@/lib/quotes/pdf")
      const blob = await renderQuotePdf(customer, profile.business_name || "OpenBids")
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = quoteFileName(draft)
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
      if (draft.status === "draft")
        toast.success(`Quote ${quoteLabel(draft)} downloaded`, {
          description: "Sending it to the client? Mark it as sent so the list shows it.",
          action: { label: "Mark as sent", onClick: () => change("status", "sent") },
          duration: 10_000
        })
    } catch {
      toast.error("The PDF could not be created. Check your connection and try again.")
    } finally {
      setBusy(null)
    }
  }

  const copyBreakdown = async () => {
    try {
      await navigator.clipboard.writeText(quoteBreakdown(draft, profile.markup_tiers))
      toast.success("Breakdown copied")
    } catch {
      toast.error("The breakdown could not be copied.")
    }
  }

  const duplicate = async () => {
    if (busy) return
    setBusy("duplicate")
    if (!(await flush())) {
      setBusy(null)
      toast.error("Save your changes before duplicating this quote.")
      return
    }
    const result = await createQuote(companyId, draft.id).catch(() => ({ ok: false as const, message: "The quote could not be duplicated. Try again." }))
    setBusy(null)
    if (!result.ok) {
      toast.error(result.message)
      return
    }
    toast.success(`Quote ${result.quote.number} created`)
    router.push(`/workspace/quotes/${result.quote.id}`)
  }

  const revise = async () => {
    if (busy) return
    setBusy("revise")
    if (!(await flush())) {
      setBusy(null)
      toast.error("Save your changes before creating a revision.")
      return
    }
    const result = await reviseQuote(companyId, draft.id).catch(() => ({ ok: false as const, message: "The revision could not be created. Try again." }))
    setBusy(null)
    if (!result.ok) {
      toast.error(result.message)
      return
    }
    toast.success(`Quote ${quoteLabel(result.quote)} created as a draft`)
    router.push(`/workspace/quotes/${result.quote.id}`)
  }

  /** Leave for another page only after pending edits are saved. */
  const go = async (href: string) => {
    if (await flush()) router.push(href)
    else toast.error("Your changes are not saved yet. Retry the save before leaving.")
  }

  const linkBid = (next: QuoteBidLink | null) => {
    setBid(next)
    change("workspace_bid_id", next?.id ?? null)
  }

  const remove = async () => {
    if (busy) return
    setBusy("delete")
    const result = await deleteQuote(companyId, saved.id, saved.version)
    setBusy(null)
    if (!result.ok) {
      toast.error(result.message)
      return
    }
    setConfirmDelete(false)
    toast.success(`Quote ${quoteLabel(saved)} deleted`)
    router.push("/workspace/quotes")
  }

  const expired = isExpired(draft)
  const missingDetails = !profile.business_name
  const latestRevision = revisions.reduce((max, item) => Math.max(max, item.revision), draft.revision)
  const newer = revisions.find((item) => item.revision === latestRevision && item.revision > draft.revision)

  return (
    <div className="space-y-5 pb-24 lg:pb-0">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button asChild size="sm" variant="ghost" className="-ml-2 h-9 sm:h-7">
            <Link
              href="/workspace/quotes"
              onClick={(event) => {
                event.preventDefault()
                void go("/workspace/quotes")
              }}
            >
              <IconArrowLeft />
              Quotes
            </Link>
          </Button>
          <WorkspaceSections />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
            <h1 className="text-2xl font-semibold tracking-tight tabular-nums">Quote {quoteLabel(draft)}</h1>
            {revisions.length > 1 ? (
              <Select value={draft.id} onValueChange={(id) => void go(`/workspace/quotes/${id}`)}>
                <SelectTrigger size="sm" className="h-9 w-auto cursor-pointer sm:h-7" aria-label="Revisions of this quote">
                  <IconVersions />
                  <SelectValue>Revision {draft.revision} of {latestRevision}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {revisions.map((item) => (
                    <SelectItem key={item.id} value={item.id} className="cursor-pointer">
                      {item.revision === 1 ? "Original" : `Revision ${item.revision}`} · {formatQuoteDate(item.issue_date)} · {formatRands(item.total_cents)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : null}
            <Select value={draft.status} onValueChange={(value) => change("status", value as Quote["status"])}>
              <SelectTrigger size="sm" className="h-9 w-36 cursor-pointer sm:h-7" aria-label="Quote status">
                <SelectValue>
                  <QuoteStatusLabel status={draft.status} expired={expired} />
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {QUOTE_STATUSES.map((status) => (
                  <SelectItem key={status} value={status} className="cursor-pointer">
                    <QuoteStatusLabel status={status} />
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <SaveIndicator state={saveState} onRetry={() => {
              stuck.current = false
              void save()
            }} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={preview ? "secondary" : "outline"}
              aria-pressed={preview}
              className="h-10 sm:h-8"
              onClick={() => setPreview((value) => !value)}
            >
              {preview ? <IconPencil /> : <IconEye />}
              {preview ? "Back to editing" : "Customer view"}
            </Button>
            <Button type="button" size="sm" className="h-10 sm:h-8" onClick={downloadPdf} disabled={busy === "pdf"}>
              {busy === "pdf" ? <Spinner /> : <IconDownload />}
              Download PDF
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" size="icon-sm" variant="ghost" className="size-10 sm:size-8" aria-label="More quote actions">
                  <IconDots />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={copyBreakdown}>
                  <IconClipboardText />
                  Copy breakdown for ClickUp
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={revise} disabled={busy !== null}>
                  <IconVersions />
                  New revision
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={duplicate} disabled={busy !== null}>
                  <IconCopy />
                  Duplicate as a new quote
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={() => setConfirmDelete(true)}>
                  <IconTrash />
                  Delete quote
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>

      {saveState === "conflict" ? (
        <Alert>
          <AlertDescription className="flex flex-wrap items-center gap-2">
            <span>{conflict ? "Someone else changed this quote while you were editing. Your edits are kept here." : "This quote was deleted by someone else."}</span>
            {conflict ? (
              <>
                <Button size="sm" onClick={() => resolveConflict(true)}>Keep my edits</Button>
                <Button size="sm" variant="outline" onClick={() => resolveConflict(false)}>Use their version</Button>
              </>
            ) : (
              <Button size="sm" variant="outline" onClick={() => resolveConflict(false)}>Back to quotes</Button>
            )}
          </AlertDescription>
        </Alert>
      ) : null}
      {newer ? (
        <Alert>
          <AlertDescription className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span>This is an earlier version. Revision {newer.revision} is the latest.</span>
            <Button asChild size="sm" variant="outline">
              <Link
                href={`/workspace/quotes/${newer.id}`}
                onClick={(event) => {
                  event.preventDefault()
                  void go(`/workspace/quotes/${newer.id}`)
                }}
              >
                Open revision {newer.revision}
              </Link>
            </Button>
          </AlertDescription>
        </Alert>
      ) : saved.status !== "draft" && !newer ? (
        <Alert>
          <AlertDescription className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span>
              This quote is marked {saved.status}. To change prices or lines after the client has it, create a revision so the original stays as sent.
            </span>
            <Button size="sm" variant="outline" onClick={revise} disabled={busy !== null}>
              {busy === "revise" ? <Spinner /> : <IconVersions />}
              New revision
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}
      {missingDetails ? (
        <Alert>
          <AlertDescription>
            Your business details and logo are not set, so the From block will be empty.
            <Button asChild size="sm" variant="outline" className="ml-3">
              <Link href="/workspace/quotes/settings">Quote settings</Link>
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-8">
          {preview ? (
            <QuotePreview data={customer} />
          ) : (
            <>
              <section className="space-y-4" aria-labelledby="quote-details">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 id="quote-details" className="text-sm font-semibold">Client and details</h2>
                  <BidLink companyId={companyId} bid={bid} onChange={linkBid} />
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="grid content-start gap-1.5">
                    <Label htmlFor="client-name">Client</Label>
                    <Input id="client-name" value={draft.client_name} maxLength={200} onChange={(event) => change("client_name", event.target.value)} className="h-10 sm:h-8" placeholder="Organisation name" autoComplete="off" />
                    <ClientPicker
                      companyId={companyId}
                      clients={clients}
                      value={{ name: draft.client_name, email: draft.client_email, address: draft.client_address }}
                      onPick={(client) => {
                        change("client_name", client.name)
                        change("client_email", client.email)
                        change("client_address", client.address)
                      }}
                      onSaved={(client) => setClients((current) => [...current.filter((item) => item.id !== client.id), client].sort((a, b) => a.name.localeCompare(b.name)))}
                    />
                  </div>
                  <div className="grid content-start gap-1.5">
                    <Label htmlFor="client-email">Client email</Label>
                    <Input id="client-email" type="email" value={draft.client_email} maxLength={254} onChange={(event) => change("client_email", event.target.value)} className="h-10 sm:h-8" />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="client-address">Client address</Label>
                    <Textarea id="client-address" rows={4} value={draft.client_address} maxLength={1000} onChange={(event) => change("client_address", event.target.value)} placeholder="One line per row" />
                  </div>
                  <div className="grid content-start gap-4">
                    <div className="grid gap-1.5">
                      <Label htmlFor="quote-subject">Subject</Label>
                      <Textarea id="quote-subject" rows={2} value={draft.subject} maxLength={500} onChange={(event) => change("subject", event.target.value)} placeholder="REQUEST FOR QUOTATION – …" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="grid gap-1.5">
                        <Label htmlFor="issue-date">Date</Label>
                        <Input
                          id="issue-date"
                          type="date"
                          required
                          value={draft.issue_date}
                          onChange={(event) => {
                            if (!event.target.value) return
                            change("issue_date", event.target.value)
                            if (draft.valid_until && draft.valid_until < event.target.value) change("valid_until", event.target.value)
                          }}
                          className="h-10 sm:h-8"
                        />
                      </div>
                      <div className="grid gap-1.5">
                        <Label htmlFor="valid-until">Valid until</Label>
                        <Input id="valid-until" type="date" min={draft.issue_date} value={draft.valid_until ?? ""} onChange={(event) => change("valid_until", event.target.value || null)} className="h-10 sm:h-8" />
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              <section className="space-y-3" aria-labelledby="quote-lines">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 id="quote-lines" className="text-sm font-semibold">Lines</h2>
                    <p className="text-xs text-muted-foreground">Shaded fields are internal and never appear on the PDF.</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <PasteLines rules={rules} room={100 - draft.lines.length} onAdd={(added) => change("lines", [...draft.lines, ...added])} />
                    {draft.lines.length ? (
                      <>
                        <TargetTotal lines={draft.lines} rules={rules} onApply={(lines) => change("lines", lines)} />
                        <ApplyMarkup onApply={(percent) => change("lines", draft.lines.map((line) => priceLine(percent === null ? { ...line, pricing: "tier" } : { ...line, pricing: "markup", markup_percent: percent }, rules)))} />
                      </>
                    ) : null}
                  </div>
                </div>
                <QuoteLines lines={draft.lines} rules={rules} lowMarginPercent={profile.low_margin_percent} onChange={(lines) => change("lines", lines)} />
              </section>

              <section className="space-y-2" aria-labelledby="quote-notes">
                <h2 id="quote-notes" className="text-sm font-semibold">Notes</h2>
                <Textarea aria-labelledby="quote-notes" rows={3} value={draft.notes} maxLength={2000} onChange={(event) => change("notes", event.target.value)} placeholder="Optional. Printed under the total, for example delivery lead time." />
              </section>
            </>
          )}
        </div>

        <aside className="lg:sticky lg:top-20" aria-label="Quote summary">
          <div className="space-y-4 rounded-lg border p-4">
            <h2 className="text-sm font-semibold">Summary</h2>
            <dl className="space-y-2 text-sm">
              <Row label="Cost" value={formatRands(totals.costCents)} muted />
              <Row label={draft.vat_rate === null ? "Selling price" : "Selling price (ex VAT)"} value={formatRands(totals.subtotalCents)} />
              <Row label="Gross profit" value={formatRands(totals.profitCents)} tone={totals.profitCents < 0 ? "critical" : undefined} />
              <Row label="Margin on price" value={formatPercent(totals.marginPercent)} tone={totals.costCents > 0 && totals.marginPercent !== null && totals.marginPercent < profile.low_margin_percent ? "warning" : undefined} />
              <Row label="Markup on cost" value={formatPercent(totals.markupPercent)} muted />
            </dl>
            <Separator />
            <div className="flex items-center gap-2">
              <Checkbox
                id="add-vat"
                checked={draft.vat_rate !== null}
                onCheckedChange={(checked) => change("vat_rate", checked === true ? profile.vat_rate : null)}
              />
              <Label htmlFor="add-vat" className="text-xs">Add VAT ({formatPercent(draft.vat_rate ?? profile.vat_rate)})</Label>
            </div>
            <dl className="space-y-2 text-sm">
              {draft.vat_rate !== null ? <Row label="VAT" value={formatRands(totals.vatCents)} /> : null}
              <div className="flex items-baseline justify-between gap-3 pt-1">
                <dt className="font-semibold">Total</dt>
                <dd className="text-lg font-semibold tabular-nums">{formatRands(totals.totalCents)}</dd>
              </div>
            </dl>
            {lowLines ? (
              <p className="rounded-md bg-warning-subtle px-3 py-2 text-xs text-warning">
                {lowLines === 1 ? "1 line is" : `${lowLines} lines are`} below your {formatPercent(profile.low_margin_percent)} margin warning.
              </p>
            ) : null}
          </div>
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-3 border-t bg-background/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="min-w-0 text-xs">
          <p className="font-semibold tabular-nums text-sm">{formatRands(totals.totalCents)}</p>
          <p className="text-muted-foreground">Margin {formatPercent(totals.marginPercent)}</p>
        </div>
        <Button size="sm" className="h-10" onClick={downloadPdf} disabled={busy === "pdf"}>
          {busy === "pdf" ? <Spinner /> : <IconDownload />}
          PDF
        </Button>
      </div>

      <Dialog open={confirmDelete} onOpenChange={(open) => !busy && setConfirmDelete(open)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete quote {quoteLabel(saved)}?</DialogTitle>
            <DialogDescription>
              {saved.revision > 1 || revisions.length > 1
                ? "This version and its lines are removed for everyone in this workspace. Other revisions stay."
                : "The quote and its lines are removed for everyone in this workspace. Its number is not reused."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDelete(false)} disabled={busy === "delete"}>Cancel</Button>
            <Button variant="destructive" onClick={remove} disabled={busy === "delete"}>
              {busy === "delete" ? <Spinner /> : null}
              Delete quote
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function Row({ label, value, muted = false, tone }: { label: string; value: string; muted?: boolean; tone?: "warning" | "critical" }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn("tabular-nums", muted && "text-muted-foreground", tone === "warning" && "font-medium text-warning", tone === "critical" && "font-medium text-destructive")}>{value}</dd>
    </div>
  )
}

function SaveIndicator({ state, onRetry }: { state: SaveState; onRetry: () => void }) {
  if (state === "error")
    return (
      <span role="status" className="flex items-center gap-2 text-xs text-destructive">
        Not saved
        <Button size="sm" variant="outline" className="h-7" onClick={onRetry}>Retry</Button>
      </span>
    )
  return (
    <span role="status" className="text-xs text-muted-foreground">
      {state === "saving" ? "Saving…" : state === "pending" ? "Unsaved changes" : state === "conflict" ? "Not saved" : "Saved"}
    </span>
  )
}

function ApplyMarkup({ onApply }: { onApply: (percent: number | null) => void }) {
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState("")
  const percent = parsePercent(value)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" size="sm" variant="outline">Markup for all lines</Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 space-y-3">
        <form
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault()
            if (percent === null) return
            onApply(percent)
            setOpen(false)
            setValue("")
          }}
        >
          <Label htmlFor="apply-markup">Set every line to</Label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Input id="apply-markup" inputMode="decimal" value={value} onChange={(event) => setValue(event.target.value)} className="h-8 pr-6 text-right tabular-nums" autoFocus />
              <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">%</span>
            </div>
            <Button type="submit" size="sm" disabled={percent === null}>Apply</Button>
          </div>
        </form>
        <Separator />
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="w-full justify-start"
          onClick={() => {
            onApply(null)
            setOpen(false)
          }}
        >
          Use tier markups on every line
        </Button>
      </PopoverContent>
    </Popover>
  )
}
