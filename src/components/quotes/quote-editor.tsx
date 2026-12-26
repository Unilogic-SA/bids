"use client"
import Link from "next/link"
import { PageTrail } from "@/components/navigation/page-trail"
import { PageBody, PageHeader, PAGE_CONTAINER } from "@/components/page-header"
import { unstable_isUnrecognizedActionError, useRouter } from "next/navigation"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  IconAdjustmentsDollar,
  IconArrowBackUp,
  IconArrowRight,
  IconChevronDown,
  IconClipboardList,
  IconCopy,
  IconDots,
  IconDownload,
  IconEye,
  IconLock,
  IconLockOpen,
  IconPencil,
  IconPercentage,
  IconProgress,
  IconSend,
  IconSettings,
  IconTarget,
  IconTrash,
  IconVersions
} from "@tabler/icons-react"
import { posthog } from "@/lib/posthog"
import { toast } from "sonner"
import { useOpenSettings } from "@/components/app-shell/settings-context"
import { useQuoteSettingsEvent } from "./quote-settings-events"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { LoadFailure } from "@/components/load-failure"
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
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { createQuote, deleteQuote, reviseQuote, updateQuote } from "@/lib/quotes/actions"
import { updateBid } from "@/lib/workspace/actions"
import { canonicalLine, sameValue } from "@/lib/quotes/lines"
import { customerQuote } from "@/lib/quotes/pdf"
import { formatPercent, formatRands, isLowMargin, parsePercent, priceLine, quoteTotals, type PricingRules } from "@/lib/quotes/pricing"
import { bidSubject, formatQuoteDate, isExpired, quoteFileName, quoteLabel } from "@/lib/quotes/presentation"
import { DateInput } from "@/components/date-input"
import { looksLikeEmail, quoteReadiness } from "@/lib/quotes/readiness"
import { quoteExpiry } from "@/lib/quotes/expiry"
import {
  QUOTE_STATUS_LABELS,
  QUOTE_STATUSES,
  type QuoteStatus,
  type Quote,
  type QuoteBidLink,
  type QuoteClient,
  type QuoteLine,
  type QuotePatch,
  type QuoteProfile,
  type QuoteRevision
} from "@/lib/quotes/types"
import { focusOnOpen } from "@/lib/focus"
import { cn } from "@/lib/utils"
import { fetchAgain } from "@/lib/read-again"
import { BidLink, ClientPicker, PasteLines, TargetTotal } from "./quote-editor-parts"
import { QuoteLines, READ_ONLY } from "./quote-lines"
import { QuotePreview } from "./quote-preview"
import { ReadinessDialog, type ReadinessIntent } from "./quote-readiness"
import { QuoteStatusBadge, QuoteStatusLabel } from "./quote-status"
import { QuotesShell } from "./quotes-shell"
import { keepSentCopies } from "./sent-copies"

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

/** One toast per quote for "marked as sent" and how its copy went. */
const sentToast = (quote: Pick<Quote, "id">) => `quote-sent-${quote.id}`

type Loaded = { quote: Quote; profile: QuoteProfile; clients: QuoteClient[]; revisions: QuoteRevision[]; bid: QuoteBidLink | null }

export function QuoteEditorPage({ id }: { id: string }) {
  return <QuotesShell next={`/workspace/quotes/${id}`}>{(context) => <QuoteLoader key={`${context.companyId}:${id}`} id={id} {...context} />}</QuotesShell>
}

function QuoteLoader({ id, companyId }: { id: string; companyId: string; workspaceName: string; owner: boolean }) {
  const [state, setState] = useState<Loaded | "missing" | "error" | null>(null)
  const [retry, setRetry] = useState(0)
  // Quote settings are edited in the settings dialog; apply saved changes to the open quote.
  useQuoteSettingsEvent("openbids:quote-profile-saved", companyId, ({ profile }) =>
    setState((current) => (current && typeof current === "object" ? { ...current, profile } : current))
  )
  useEffect(() => {
    const controller = new AbortController()
    fetchAgain(`/api/workspace/quotes?${new URLSearchParams({ company: companyId, quote: id })}`, { signal: controller.signal, cache: "no-store" })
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
      <div aria-busy="true">
        <span className="sr-only" role="status">Loading quote…</span>
        <div className="border-b">
          <div className={cn(PAGE_CONTAINER, "space-y-4 py-6 md:py-8")}>
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-8 w-64 md:h-9" />
          </div>
        </div>
        <PageBody>
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <Skeleton className="h-96 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        </PageBody>
      </div>
    )
  if (state === "missing" || state === "error")
    return (
      <PageBody className="py-8">
        {state === "missing" ? (
          <Alert>
            <AlertDescription className="flex flex-wrap items-center gap-x-3 gap-y-2">
              This quote was not found. It may have been deleted.
              <Button asChild size="sm" variant="outline" className="text-foreground">
                <Link href="/workspace/quotes">Back to quotes</Link>
              </Button>
            </AlertDescription>
          </Alert>
        ) : (
          <LoadFailure onRetry={() => { setState(null); setRetry((value) => value + 1) }}>This quote could not be loaded.</LoadFailure>
        )}
      </PageBody>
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
  const openSettings = useOpenSettings()
  useQuoteSettingsEvent("openbids:quote-clients-changed", companyId, (detail) => setClients(detail.clients))
  const [bid, setBid] = useState(initialBid)
  const [saved, setSaved] = useState(initial)
  const [draft, setDraft] = useState(initial)
  const [saveState, setSaveState] = useState<SaveState>("saved")
  const [conflict, setConflict] = useState<Quote | null>(null)
  const [preview, setPreview] = useState(false)
  const [busy, setBusy] = useState<"pdf" | "duplicate" | "revise" | "delete" | "send" | "bid" | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [confirmDraft, setConfirmDraft] = useState(false)
  const [check, setCheck] = useState<ReadinessIntent | null>(null)
  const inFlight = useRef<Promise<boolean> | null>(null)
  const stuck = useRef(false)
  const [settled, setSettled] = useState(0)
  const latest = useRef({ saved, draft })
  useEffect(() => {
    latest.current = { saved, draft }
  }, [saved, draft])
  const printed = useRef(profile)
  useEffect(() => {
    printed.current = profile
  }, [profile])

  const rules = profile
  const totals = useMemo(() => quoteTotals(draft.lines, draft.vat_rate), [draft.lines, draft.vat_rate])
  const lowLines = draft.lines.filter((line) => isLowMargin(line, profile.low_margin_percent)).length
  const customer = useMemo(() => customerQuote(draft, profile), [draft, profile])
  const dirty = Object.keys(diff(saved, draft)).length > 0

  /** A quote just marked as sent keeps its PDF with its bid. Takes the quote as the database saved it. */
  const keepCopy = useCallback((sent: Quote) => {
    if (sent.workspace_bid_id) void keepSentCopies({ companyId, quotes: [sent], read: async () => ({ quotes: [sent], profile: printed.current }), toastId: sentToast(sent) })
  }, [companyId])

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
          if (base.status !== "sent" && result.quote.status === "sent") keepCopy(result.quote)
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
          // Our own earlier save may have arrived although its answer didn't.
          if (patch.status === "sent" && result.quote?.status === "sent") keepCopy(result.quote)
          setConflict(result.quote ?? null)
          setSaveState("conflict")
          return false
        }
        setSaveState("error")
        if (result.code === "invalid") toast.error(result.message)
        return false
      } catch (error) {
        // After a deploy, this tab's Server Actions no longer exist (HTTP 409).
        // Retrying every 5 seconds can never succeed, so stop and ask for a reload.
        if (unstable_isUnrecognizedActionError(error)) {
          stuck.current = true
          toast.error("OpenBids was updated while this quote was open. Reload the page to keep saving.", {
            id: "stale-deployment",
            duration: Infinity,
            action: { label: "Reload", onClick: () => window.location.reload() }
          })
        }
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
  }, [companyId, keepCopy])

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
    if (busy === "pdf") return
    setCheck(null)
    setBusy("pdf")
    try {
      const [{ renderQuotePdf }, { saveFile }] = await Promise.all([import("@/lib/quotes/pdf"), import("@/lib/quotes/download")])
      saveFile(await renderQuotePdf(customer, profile.business_name || "OpenBids"), quoteFileName(draft))
      if (draft.status === "draft")
        toast.success(`Quote ${quoteLabel(draft)} downloaded`, {
          description: "Sending it to the client? Mark it as sent so the list shows it.",
          action: { label: "Mark as sent", onClick: () => setCheck("send") },
          duration: 10_000
        })
    } catch {
      toast.error("The PDF could not be created. Check your connection and try again.")
    } finally {
      setBusy(null)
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
    posthog.capture("quote_created", { source: "duplicate" })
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
    posthog.capture("quote_revised", { revision: result.quote.revision })
    toast.success(`Quote ${quoteLabel(result.quote)} created as a draft`)
    router.push(`/workspace/quotes/${result.quote.id}`)
  }

  /** Leave for another page only after pending edits are saved. */
  const leave = async () => {
    if (await flush()) return true
    toast.error("Your changes are not saved yet. Retry the save before leaving.")
    return false
  }
  const go = async (href: string) => {
    if (await leave()) router.push(href)
  }

  const linkBid = (next: QuoteBidLink | null) => {
    // An empty subject, or one still as the last bid filled it, takes the new
    // bid's tender number: buyers match quotes to their request by it. Typed or
    // cleared text stays, and a locked quote can change only its bid link.
    if (next && next.id !== bid?.id && draft.status === "draft") {
      const subject = draft.subject.trim()
      const filled = bidSubject(next)
      if (filled && (!subject || (bid && subject === bidSubject(bid)))) change("subject", filled)
    }
    setBid(next)
    change("workspace_bid_id", next?.id ?? null)
  }

  const remove = async () => {
    if (busy) return
    setBusy("delete")
    const result = await deleteQuote(companyId, saved.id, saved.version).catch(() => ({ ok: false as const, message: "The quote could not be deleted. Try again." }))
    setBusy(null)
    if (!result.ok) {
      toast.error(result.message)
      return
    }
    setConfirmDelete(false)
    posthog.capture("quote_deleted", { status: saved.status })
    toast.success(`Quote ${quoteLabel(saved)} deleted`)
    router.push("/workspace/quotes")
  }

  const expired = isExpired(draft)
  const expiry = quoteExpiry(draft)
  // Anything past draft is what the client has: read-only until a revision or
  // a move back to draft. The database enforces the same rule.
  const locked = draft.status !== "draft"
  const nextStep = draft.status === "draft" ? "send" : draft.status === "sent" ? "outcome" : null
  const readiness = useMemo(() => quoteReadiness(draft, profile, undefined, bid?.closing_at ?? null), [draft, profile, bid?.closing_at])
  const pdfReadiness = useMemo(() => ({ ...readiness, warnings: readiness.warnings.filter((issue) => issue.id !== "email") }), [readiness])

  /** Change the status and save it now, not on the autosave timer. */
  const commitStatus = async (next: QuoteStatus) => {
    change("status", next)
    latest.current = { saved: latest.current.saved, draft: { ...latest.current.draft, status: next } }
    return flush()
  }

  // The bid this quote prices, when it lags behind the quote: a sent quote
  // means the bid went in; an accepted one means it was won.
  const bidStep =
    bid?.stage && !bid.outcome
      ? draft.status === "accepted"
        ? ("won" as const)
        : draft.status === "sent" && bid.stage !== "submitted"
          ? ("submitted" as const)
          : null
      : null
  const syncBid = async () => {
    if (!bid?.stage || !bid.version || !bidStep || busy) return
    setBusy("bid")
    const submit = bid.stage === "submitted" ? {} : { stage: "submitted" as const, submitted_at: new Date().toISOString() }
    const result = await updateBid(companyId, bid.id, bid.version, bidStep === "won" ? { ...submit, outcome: "won" } : submit).catch(() => null)
    setBusy(null)
    if (!result?.ok || !result.bid) {
      if (result && !result.ok && result.code === "conflict" && result.bid) setBid({ ...bid, stage: result.bid.stage, outcome: result.bid.outcome, version: result.bid.version })
      return void toast.error(result && !result.ok ? result.message : "The bid could not be updated. Try again.")
    }
    setBid({ ...bid, stage: result.bid.stage, outcome: result.bid.outcome, version: result.bid.version })
    posthog.capture("bid_stage_changed", { stage: result.bid.stage, outcome: result.bid.outcome, source: "quote" })
    toast.success(bidStep === "won" ? "Bid recorded as won" : "Bid marked as submitted", {
      action: { label: "Open bid", onClick: () => void go(`/workspace?bid=${bid.id}`) }
    })
  }
  const markSent = async () => {
    setBusy("send")
    const done = await commitStatus("sent")
    setBusy(null)
    setCheck(null)
    if (done) {
      posthog.capture("quote_status_changed", { status: "sent", total_cents: draft.total_cents })
      // With a bid, the copy's toast says it.
      if (!latest.current.saved.workspace_bid_id) toast.success(`Quote ${quoteLabel(draft)} marked as sent`)
    }
  }

  /** Every status change goes through here, so sending is always checked. */
  const setStatus = (next: QuoteStatus) => {
    if (next === draft.status || busy) return
    if (next === "sent" && draft.status === "draft") return setCheck("send")
    if (next === "draft") return setConfirmDraft(true)
    change("status", next)
    posthog.capture("quote_status_changed", { status: next, total_cents: draft.total_cents })
    toast.success(`Quote ${quoteLabel(draft)} marked as ${QUOTE_STATUS_LABELS[next].toLowerCase()}`, { id: next === "sent" ? sentToast(draft) : undefined })
  }

  const requestPdf = () => {
    if (busy) return
    if (pdfReadiness.blockers.length || pdfReadiness.warnings.length) setCheck("pdf")
    else void downloadPdf()
  }

  const missingDetails = !profile.business_name
  const latestRevision = revisions.reduce((max, item) => Math.max(max, item.revision), draft.revision)
  const newer = revisions.find((item) => item.revision === latestRevision && item.revision > draft.revision)

  return (
    <>
      <PageHeader
        trail={
          <PageTrail
            items={[
              { name: "Quotes", path: "/workspace/quotes" },
              { name: `Quote ${quoteLabel(draft)}`, path: `/workspace/quotes/${draft.id}` },
            ]}
            beforeLeave={leave}
          />
        }
        title={<span className="tabular-nums">Quote {quoteLabel(draft)}</span>}
        actions={
          <>
            <SaveIndicator state={saveState} onRetry={() => {
              stuck.current = false
              void save()
            }} />
            <Button
              type="button"
              size="sm"
              variant={preview ? "secondary" : "ghost"}
              aria-pressed={preview}
              onClick={() => setPreview((value) => !value)}
            >
              {preview ? <IconPencil data-icon="inline-start" /> : <IconEye data-icon="inline-start" />}
              {preview ? (locked ? "Back to the quote" : "Back to editing") : "Customer view"}
            </Button>
            <Button type="button" size="sm" className="hidden lg:inline-flex" onClick={requestPdf} disabled={busy === "pdf"}>
              {busy === "pdf" ? <Spinner data-icon="inline-start" /> : <IconDownload data-icon="inline-start" />}
              Download PDF
            </Button>
            {nextStep === "send" ? (
              <Button type="button" size="sm" className="hidden lg:inline-flex" onClick={() => setStatus("sent")} disabled={busy !== null}>
                <IconSend data-icon="inline-start" />
                Mark as sent
              </Button>
            ) : nextStep === "outcome" ? (
              <OutcomeMenu onPick={setStatus} disabled={busy !== null} className="hidden lg:inline-flex" />
            ) : null}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" size="icon-sm" variant="ghost" aria-label="More quote actions">
                  <IconDots />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuItem onSelect={revise} disabled={busy !== null}>
                  <IconVersions />
                  New revision
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={duplicate} disabled={busy !== null}>
                  <IconCopy />
                  Duplicate as a new quote
                </DropdownMenuItem>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>
                    <IconProgress />
                    Change status
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent>
                    {QUOTE_STATUSES.filter((status) => status !== draft.status).map((status) => (
                      <DropdownMenuItem key={status} onSelect={() => setStatus(status)} disabled={busy !== null}>
                        <QuoteStatusLabel status={status} />
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuSeparator />
                {/* What the client received stays: only drafts can be deleted. */}
                <DropdownMenuItem variant="destructive" onSelect={() => setConfirmDelete(true)} disabled={draft.status !== "draft"}>
                  <IconTrash />
                  Delete quote
                </DropdownMenuItem>
                {draft.status !== "draft" ? (
                  <DropdownMenuLabel className="pt-0 text-xs font-normal text-muted-foreground">Move back to draft to delete.</DropdownMenuLabel>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        }
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <QuoteStatusBadge status={draft.status} expired={expired} />
            {expiry?.tone === "warning" ? <span className="text-xs font-medium text-warning">{expiry.text}</span> : null}
            {revisions.length > 1 ? (
              <Select value={draft.id} onValueChange={(id) => void go(`/workspace/quotes/${id}`)}>
                <SelectTrigger size="sm" className="w-auto cursor-pointer" aria-label="Revisions of this quote">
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
        </div>
      </PageHeader>
      <PageBody className="lg:pb-10">

      {saveState === "conflict" ? (
        <Alert>
          <AlertDescription className="flex flex-wrap items-center gap-2">
            <span>{conflict ? "Someone else changed this quote while you were editing. Your edits are kept here." : "This quote was deleted by someone else."}</span>
            {conflict ? (
              <>
                <Button size="sm" onClick={() => resolveConflict(true)}>Keep my edits</Button>
                <Button size="sm" onClick={() => resolveConflict(false)}>Use their version</Button>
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
            <Button asChild size="sm">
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
      ) : locked ? (
        <Alert>
          <IconLock />
          <AlertDescription className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span>
              {draft.status === "sent" ? "Sent" : `${QUOTE_STATUS_LABELS[draft.status]}, sent`}
              {saved.sent_at ? ` on ${formatQuoteDate(saved.sent_at)}` : ""}. Prices and lines are locked so they match what the client has.
            </span>
            <span className="flex flex-wrap gap-2">
              <Button size="sm" onClick={revise} disabled={busy !== null}>
                {busy === "revise" ? <Spinner data-icon="inline-start" /> : <IconVersions data-icon="inline-start" />}
                New revision
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setStatus("draft")} disabled={busy !== null}>
                <IconLockOpen data-icon="inline-start" />
                Move back to draft
              </Button>
            </span>
            {bidStep && bid?.stage ? (
              <span className="flex w-full flex-wrap items-center gap-x-3 gap-y-2 border-t pt-2">
                <span className="text-muted-foreground">
                  {bidStep === "won" ? "The bid has no result yet." : "The bid isn’t marked as submitted yet."}
                </span>
                <Button size="sm" onClick={syncBid} disabled={busy !== null}>
                  {busy === "bid" ? <Spinner data-icon="inline-start" /> : <IconArrowRight data-icon="inline-start" />}
                  {bidStep === "won" ? "Record bid as won" : "Mark bid as submitted"}
                </Button>
              </span>
            ) : null}
          </AlertDescription>
        </Alert>
      ) : null}
      {missingDetails ? (
        <Alert>
          <AlertDescription>
            Your business details and logo are not set, so the From block will be empty.
            <Button size="sm" className="ml-3" onClick={(event) => openSettings("quotes", event.currentTarget)}>
              Quote settings
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-4">
          {preview ? (
            <QuotePreview data={customer} />
          ) : (
            <>
              <section className="overflow-hidden rounded-xl bg-card ring-1 ring-border" aria-labelledby="quote-details">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                  <h2 id="quote-details" className="font-heading text-base font-medium">Client and details</h2>
                  <BidLink companyId={companyId} bid={bid} onChange={linkBid} />
                </div>
                <fieldset disabled={locked} className={cn(READ_ONLY, "grid gap-4 p-4 md:grid-cols-2")}>
                  <div className="grid content-start gap-1.5">
                    <Label htmlFor="client-name">Client</Label>
                    <Input id="client-name" value={draft.client_name} maxLength={200} onChange={(event) => change("client_name", event.target.value)} placeholder="Organisation name" autoComplete="off" />
                    {locked ? null : <ClientPicker
                      companyId={companyId}
                      clients={clients}
                      value={{ name: draft.client_name, email: draft.client_email, address: draft.client_address }}
                      onPick={(client) => {
                        change("client_name", client.name)
                        change("client_email", client.email)
                        change("client_address", client.address)
                      }}
                      onSaved={(client) => setClients((current) => [...current.filter((item) => item.id !== client.id), client].sort((a, b) => a.name.localeCompare(b.name)))}
                    />}
                  </div>
                  <div className="grid content-start gap-1.5">
                    <Label htmlFor="client-email">Client email</Label>
                    <Input
                      id="client-email"
                      type="email"
                      value={draft.client_email}
                      maxLength={254}
                      aria-invalid={draft.client_email.trim() !== "" && !looksLikeEmail(draft.client_email) ? true : undefined}
                      onChange={(event) => change("client_email", event.target.value)}
                    />
                  </div>
                  <div className="grid content-start gap-1.5">
                    <Label htmlFor="client-address">Client address</Label>
                    <Textarea id="client-address" rows={4} value={draft.client_address} maxLength={1000} onChange={(event) => change("client_address", event.target.value)} placeholder="One line per row" />
                  </div>
                  <div className="@container grid content-start gap-4">
                    <div className="grid gap-1.5">
                      <Label htmlFor="quote-subject">Subject</Label>
                      <Textarea id="quote-subject" rows={2} value={draft.subject} maxLength={500} onChange={(event) => change("subject", event.target.value)} placeholder="REQUEST FOR QUOTATION – …" />
                    </div>
                    {/* Side by side only when each date field has room for its value and picker icon. */}
                    <div className="grid gap-4 @[22rem]:grid-cols-2">
                      <div className="grid gap-1.5">
                        <Label htmlFor="issue-date">Date</Label>
                        <DateInput
                          id="issue-date"
                          required
                          value={draft.issue_date}
                          onValueChange={(value) => {
                            if (!value) return
                            change("issue_date", value)
                            if (draft.valid_until && draft.valid_until < value) change("valid_until", value)
                          }}
                        />
                      </div>
                      <div className="grid gap-1.5">
                        <Label htmlFor="valid-until">Valid until</Label>
                        <DateInput id="valid-until" min={draft.issue_date} value={draft.valid_until ?? ""} placeholder="No end date" onValueChange={(value) => change("valid_until", value || null)} />
                      </div>
                    </div>
                  </div>
                </fieldset>
              </section>

              <section className="overflow-hidden rounded-xl bg-card ring-1 ring-border" aria-labelledby="quote-lines">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                  <div>
                    <h2 id="quote-lines" className="font-heading text-base font-medium">Lines</h2>
                    <p className="text-sm text-muted-foreground">Fields with a lock are internal and never appear on the PDF.</p>
                  </div>
                  {locked ? null : (
                    <PricingMenu
                      lines={draft.lines}
                      rules={rules}
                      onChange={(lines) => change("lines", lines)}
                    />
                  )}
                </div>
                <div className="space-y-5 p-4">
                {/* QuoteLines disables its own inputs when locked: a phone row must still open read-only. */}
                <QuoteLines lines={draft.lines} rules={rules} lowMarginPercent={profile.low_margin_percent} readOnly={locked} onChange={(lines) => change("lines", lines)} />

              <div className="space-y-2">
                <h3 id="quote-notes" className="text-sm font-medium">Notes</h3>
                <Textarea aria-labelledby="quote-notes" disabled={locked} rows={3} value={draft.notes} maxLength={2000} onChange={(event) => change("notes", event.target.value)} placeholder="Optional. Printed under the total, for example delivery lead time." className="disabled:cursor-default disabled:opacity-100" />
              </div>
                </div>
              </section>
            </>
          )}
        </div>

        <aside className="lg:sticky lg:top-20" aria-label="Quote summary">
          <div className="space-y-4 rounded-xl bg-card p-4 ring-1 ring-border">
            <h2 className="font-heading text-base font-medium">{preview ? "What the client sees" : "Summary"}</h2>
            {preview ? null : (
              <dl className="space-y-2 text-sm">
                <Row label="Cost" value={formatRands(totals.costCents)} muted />
                <Row label={draft.vat_rate === null ? "Selling price" : "Selling price (ex VAT)"} value={formatRands(totals.subtotalCents)} />
                <Row label="Gross profit" value={formatRands(totals.profitCents)} tone={totals.profitCents < 0 ? "critical" : undefined} />
                <Row label="Margin on price" value={formatPercent(totals.marginPercent)} tone={totals.costCents > 0 && totals.marginPercent !== null && totals.marginPercent < profile.low_margin_percent ? "warning" : undefined} />
                <Row label="Markup on cost" value={formatPercent(totals.markupPercent)} muted />
              </dl>
            )}
            {preview ? null : (
              <>
                <Separator />
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="add-vat"
                    disabled={locked}
                    checked={draft.vat_rate !== null}
                    onCheckedChange={(checked) => change("vat_rate", checked === true ? profile.vat_rate : null)}
                  />
                  <Label htmlFor="add-vat" className="text-xs">Add VAT ({formatPercent(draft.vat_rate ?? profile.vat_rate)})</Label>
                </div>
              </>
            )}
            <dl className="space-y-2 text-sm">
              {preview ? <Row label={draft.vat_rate === null ? "Subtotal" : "Subtotal (ex VAT)"} value={formatRands(totals.subtotalCents)} /> : null}
              {draft.vat_rate !== null ? <Row label="VAT" value={formatRands(totals.vatCents)} /> : null}
              <div className="flex items-baseline justify-between gap-3 pt-1">
                <dt className="font-semibold">Total</dt>
                <dd className="text-lg font-semibold tabular-nums">{formatRands(totals.totalCents)}</dd>
              </div>
            </dl>
            {preview ? (
              <p className="text-xs text-muted-foreground">Cost, profit and margin are hidden while you show the customer view.</p>
            ) : lowLines ? (
              <p className="rounded-md bg-warning-subtle px-3 py-2 text-xs text-warning">
                {lowLines === 1 ? "1 line is" : `${lowLines} lines are`} below your {formatPercent(profile.low_margin_percent)} margin warning.
              </p>
            ) : null}
          </div>
        </aside>
      </div>

      {/* Sticky inside the content column, so it never covers the sidebar. */}
      <div data-bottom-bar className="sticky bottom-0 short:static z-20 -mx-4 -mb-6 flex items-center justify-between gap-3 border-t bg-card/95 px-4 py-3 backdrop-blur md:-mx-6 md:px-6 lg:hidden">
        <div className="min-w-0 text-xs">
          <p className="font-semibold tabular-nums text-sm">{formatRands(totals.totalCents)}</p>
          <p className="text-muted-foreground">{preview ? "Customer view" : `Margin ${formatPercent(totals.marginPercent)}`}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={requestPdf} disabled={busy === "pdf"}>
            {busy === "pdf" ? <Spinner data-icon="inline-start" /> : <IconDownload data-icon="inline-start" />}
            PDF
          </Button>
          {nextStep === "send" ? (
            <Button size="sm" onClick={() => setStatus("sent")} disabled={busy !== null}>
              <IconSend data-icon="inline-start" />
              Mark as sent
            </Button>
          ) : nextStep === "outcome" ? (
            <OutcomeMenu onPick={setStatus} disabled={busy !== null} />
          ) : null}
        </div>
      </div>

      <ReadinessDialog
        intent={check}
        label={quoteLabel(draft)}
        readiness={check === "pdf" ? pdfReadiness : readiness}
        busy={busy === "send" || busy === "pdf"}
        onConfirm={() => void (check === "send" ? markSent() : downloadPdf())}
        onClose={() => setCheck(null)}
      />

      <Dialog open={confirmDraft} onOpenChange={(open) => !busy && setConfirmDraft(open)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Move quote {quoteLabel(draft)} back to draft?</DialogTitle>
            <DialogDescription>
              Prices and lines unlock. Do this only if the client never received this version. If they did, create a revision so the original stays as sent.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDraft(false)}>Cancel</Button>
            <Button
              onClick={() => {
                setConfirmDraft(false)
                void revise()
              }}
            >
              New revision instead
            </Button>
            <Button
              onClick={async () => {
                setConfirmDraft(false)
                if (await commitStatus("draft")) toast.success(`Quote ${quoteLabel(draft)} is a draft again`)
              }}
            >
              Move to draft
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
      </PageBody>
    </>
  )
}

/** Keeps locked fields readable: disabled, but not faded. */

/** The next step for a sent quote: record what the client decided. */
/**
 * A native date picker that reads "12 Dec 2026" instead of the browser's
 * numeric format. The formatted date sits over the input; while the field has
 * focus the native value shows, so typing a date still works.
 */
function OutcomeMenu({ onPick, disabled, className }: { onPick: (status: QuoteStatus) => void; disabled: boolean; className?: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" size="sm" className={cn(className)} disabled={disabled}>
          Record outcome
          <IconChevronDown data-icon="inline-end" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => onPick("accepted")}>
          <QuoteStatusLabel status="accepted" />
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onPick("declined")}>
          <QuoteStatusLabel status="declined" />
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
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
        <Button size="sm" onClick={onRetry}>Retry</Button>
      </span>
    )
  return (
    <span role="status" className="text-xs text-muted-foreground">
      {state === "saving" ? "Saving…" : state === "pending" ? "Unsaved changes" : state === "conflict" ? "Not saved" : "Saved"}
    </span>
  )
}

type PricingTool = "paste" | "target" | "markup" | null

/** One menu for the tools that price many lines at once. */
function PricingMenu({ lines, rules, onChange }: { lines: QuoteLine[]; rules: PricingRules; onChange: (lines: QuoteLine[]) => void }) {
  const openSettings = useOpenSettings()
  const [tool, setTool] = useState<PricingTool>(null)
  const costed = lines.some((line) => line.unit_cost_cents > 0)
  const setAll = (percent: number | null) =>
    onChange(lines.map((line) => priceLine(percent === null ? { ...line, pricing: "tier" } : { ...line, pricing: "markup", markup_percent: percent }, rules)))
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" size="sm" variant="outline">
            <IconAdjustmentsDollar data-icon="inline-start" />
            Pricing
            <IconChevronDown data-icon="inline-end" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuItem disabled={lines.length >= 100} onSelect={() => setTool("paste")}>
            <IconClipboardList />
            Paste lines from a spreadsheet…
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem disabled={!costed} onSelect={() => setTool("target")}>
            <IconTarget />
            Price to a target total…
          </DropdownMenuItem>
          <DropdownMenuItem disabled={!lines.length} onSelect={() => setTool("markup")}>
            <IconPercentage />
            Same markup on every line…
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={!lines.length || lines.every((line) => line.pricing === "tier")}
            onSelect={() => {
              const previous = lines
              setAll(null)
              toast.success("Every line now uses your tier markups", {
                action: { label: "Undo", onClick: () => onChange(previous) }
              })
            }}
          >
            <IconArrowBackUp />
            Reset every line to tier markups
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => openSettings("quotes", null)}>
            <IconSettings />
            Edit markup tiers
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <PasteLines rules={rules} room={100 - lines.length} open={tool === "paste"} onOpenChange={(open) => setTool(open ? "paste" : null)} onAdd={(added) => onChange([...lines, ...added])} />
      <TargetTotal lines={lines} rules={rules} open={tool === "target"} onOpenChange={(open) => setTool(open ? "target" : null)} onApply={onChange} />
      <ApplyMarkup open={tool === "markup"} onOpenChange={(open) => setTool(open ? "markup" : null)} onApply={setAll} />
    </>
  )
}

function ApplyMarkup({ open, onOpenChange, onApply }: { open: boolean; onOpenChange: (open: boolean) => void; onApply: (percent: number) => void }) {
  const [value, setValue] = useState("")
  const percent = parsePercent(value)
  const close = () => {
    onOpenChange(false)
    setValue("")
  }
  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent className="sm:max-w-sm">
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            if (percent === null) return
            onApply(percent)
            close()
          }}
        >
          <DialogHeader>
            <DialogTitle>Same markup on every line</DialogTitle>
            <DialogDescription>Replaces the tier or manual markup on each line. Reset to tiers from the Pricing menu.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-1.5">
            <Label htmlFor="apply-markup">Markup on cost</Label>
            <div className="relative">
              <Input id="apply-markup" inputMode="decimal" value={value} onChange={(event) => setValue(event.target.value)} className="pr-7 text-right tabular-nums" ref={focusOnOpen} />
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">%</span>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={close}>Cancel</Button>
            <Button type="submit" disabled={percent === null}>Apply to every line</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
