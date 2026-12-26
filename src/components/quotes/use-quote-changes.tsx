"use client"
import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"
import type { RowSelection } from "@/components/workspace/use-row-selection"
import { useWorkspace } from "@/components/workspace/workspace-provider"
import { posthog } from "@/lib/posthog"
import { createQuote, deleteQuotes, reviseQuote, updateQuoteStatuses } from "@/lib/quotes/actions"
import { changeQuotes, statusChange, undoStatus, type ChangeResult, type QuoteRow } from "@/lib/quotes/bulk"
import { quoteLabel } from "@/lib/quotes/presentation"
import { quoteReadiness } from "@/lib/quotes/readiness"
import { QUOTE_STATUS_LABELS, type Quote, type QuoteChanges, type QuoteProfile, type QuoteStatus, type QuoteSummary } from "@/lib/quotes/types"
import { fetchAgain } from "@/lib/read-again"
import { QuotesCheckDialog, type QuotesCheck } from "./quotes-check-dialog"
import { keepSentCopies, withdrawSentCopies } from "./sent-copies"

type Whole = { quotes: Quote[]; profile: QuoteProfile; closings: Record<string, string | null> }
type Ask =
  | ({ kind: "check"; profile: QuoteProfile; settledQuotes: QuoteRow[]; bar: boolean } & QuotesCheck)
  | { kind: "draft"; quotes: QuoteRow[]; bar: boolean }
  | { kind: "delete"; quotes: QuoteRow[]; kept: number; bar: boolean }

const count = (number: number) => `${number} quote${number === 1 ? "" : "s"}`
/** "Quote 110958" for one, "3 quotes" for more. */
const named = (quotes: Pick<QuoteRow, "number" | "revision">[]) => (quotes.length === 1 ? `Quote ${quoteLabel(quotes[0])}` : count(quotes.length))
const inSentence = (quotes: QuoteRow[]) => named(quotes).replace(/^Quote/, "quote")

/**
 * Everything the list can do to a quote or to all the ticked ones, with the same
 * checks and questions as the editor. `bar` is true when it was asked for all
 * the ticked ones: then a failure is told there, and those quotes stay ticked.
 */
export function useQuoteChanges({
  companyId,
  selection,
  onSaved,
  onChanged
}: {
  companyId: string
  selection: RowSelection
  /** Saved quotes, to show at once; null for a deleted one. */
  onSaved: (changes: Map<string, QuoteSummary | null>) => void
  /** Something may have changed, so read the list again. */
  onChanged: () => void
}) {
  const router = useRouter()
  const workspace = useWorkspace()
  const [working, setWorking] = useState<{ label: string; ids: Set<string> } | null>(null)
  const [failure, setFailure] = useState("")
  const [ask, setAsk] = useState<Ask | null>(null)
  const locked = useRef(false)
  // A new search or page can take the list away while a change is still being saved.
  const shown = useRef(true)
  useEffect(() => {
    shown.current = true
    return () => {
      shown.current = false
    }
  }, [])

  /** One thing at a time. Null when something else is still going, or it broke. */
  async function exclusive<T>(label: string, quotes: Pick<QuoteRow, "id">[], task: () => Promise<T>): Promise<T | null> {
    if (locked.current) return null
    locked.current = true
    setFailure("")
    setWorking({ label, ids: new Set(quotes.map((quote) => quote.id)) })
    try {
      return await task()
    } finally {
      locked.current = false
      setWorking(null)
    }
  }
  const fail = (message: string, bar: boolean) => (bar && shown.current ? setFailure(message) : void toast.error(message))

  /** Saves one change to every quote and shows it. Says which ones failed. */
  async function save(label: string, quotes: QuoteRow[], write: (refs: { id: string; version: number }[]) => Promise<QuoteChanges>, bar: boolean, verb = "updated"): Promise<ChangeResult | null> {
    const result = await exclusive(label, quotes, () => workspace.trackOperation(changeQuotes(quotes, write, workspace.accountGuard())))
    if (!result) return null
    setAsk(null)
    onSaved(new Map(result.done.map(({ before, after }) => [before.id, after])))
    onChanged()
    if (result.failed.size) {
      const failed = quotes.filter((quote) => result.failed.has(quote.id))
      fail(`${named(failed)} could not be ${verb}. ${result.message}`, bar)
      if (bar) selection.only(result.failed)
    }
    return result
  }

  async function giveStatus(quotes: QuoteRow[], status: QuoteStatus, bar: boolean) {
    const result = await save(status === "sent" ? "Marking as sent…" : "Saving…", quotes, (refs) => updateQuoteStatuses(companyId, refs, status), bar)
    if (!result) return result
    const changed = result.done.map(({ before }) => before)
    // The ones that failed are looked at too: the change can arrive although its answer doesn't.
    const linked = status === "sent" ? quotes.filter((quote) => quote.workspace_bid_id) : []
    if (linked.length) {
      let undone: Promise<Set<string>> | undefined
      const copies = keepSentCopies({
        companyId,
        quotes: linked,
        marked: changed,
        read: readWhole,
        toastId: crypto.randomUUID(),
        undo: changed.length
          ? () => {
              undone = undo(result.done)
              void withdrawSentCopies(companyId, copies, undone)
            }
          : undefined,
        undone: () => undone
      })
    }
    for (const quote of changed) posthog.capture("quote_status_changed", { status, total_cents: quote.total_cents, source: "list" })
    // The copies' toast says the same, and how they went.
    if (!changed.length || linked.length) return result
    toast.success(status === "draft" ? `${named(changed)} ${changed.length === 1 ? "is a draft" : "are drafts"} again` : `${named(changed)} marked as ${QUOTE_STATUS_LABELS[status].toLowerCase()}`, {
      // Going back to draft forgets when a quote was sent, so that can't be put back.
      action: status === "draft" ? undefined : { label: "Undo", onClick: () => void undo(result.done) }
    })
    return result
  }
  /** Answers with the quotes that are drafts again. */
  async function undo(done: ChangeResult["done"]) {
    const drafts = new Set<string>()
    for (const { status, quotes } of undoStatus(done)) {
      const result = await save("Undoing…", quotes, (refs) => updateQuoteStatuses(companyId, refs, status), false, "put back")
      if (status === "draft") for (const { before } of result?.done ?? []) drafts.add(before.id)
    }
    return drafts
  }
  async function readWhole(ids: string[]) {
    const response = await fetchAgain(`/api/workspace/quotes?${new URLSearchParams({ company: companyId, ids: ids.join(",") })}`, { cache: "no-store" })
    if (!response.ok) throw new Error("Quotes unavailable")
    return (await response.json()) as Whole
  }

  /** Reads the quotes whole and runs the editor's check on each. */
  async function check(intent: "send" | "pdf", picked: QuoteRow[], settledQuotes: QuoteRow[], bar: boolean) {
    const whole = await exclusive("Checking…", picked, () => readWhole(picked.map((quote) => quote.id))).catch(() => "failed" as const)
    if (whole === "failed") return fail(`${named(picked)} could not be checked. Check your connection and try again.`, bar)
    if (!whole || !shown.current) return
    // In the list's order, and only what is still as the list showed it.
    const found = picked.flatMap((row) => whole.quotes.filter((quote) => quote.id === row.id && (intent === "pdf" || quote.status === row.status)))
    if (found.length < picked.length) onChanged()
    const checked = found.map((quote) => {
      const readiness = quoteReadiness(quote, whole.profile, undefined, quote.workspace_bid_id ? (whole.closings[quote.workspace_bid_id] ?? null) : null)
      // A PDF can go out by hand, so a missing email is only worth saying before sending.
      return { quote, readiness: intent === "pdf" ? { ...readiness, warnings: readiness.warnings.filter((issue) => issue.id !== "email") } : readiness }
    })
    const next = { kind: "check" as const, intent, checked, settled: settledQuotes.length, settledQuotes, gone: picked.length - found.length, profile: whole.profile, bar }
    if (intent === "pdf" && checked.length === picked.length && checked.every(({ readiness }) => !readiness.blockers.length && !readiness.warnings.length)) return void makePdfs(next)
    setAsk(next)
  }
  async function confirmCheck(asked: Extract<Ask, { kind: "check" }>) {
    if (asked.intent === "pdf") {
      setAsk(null)
      return void makePdfs(asked)
    }
    const waiting = asked.checked.filter(({ readiness }) => readiness.blockers.length).map(({ quote }) => quote.id)
    const ready = asked.checked.filter(({ readiness }) => !readiness.blockers.length).map(({ quote }) => quote)
    const result = await giveStatus([...ready, ...asked.settledQuotes], "sent", asked.bar)
    // The ones to fix stay ticked with any that failed, so they can be found again.
    if (result && asked.bar && waiting.length) selection.only([...result.failed, ...waiting])
  }
  async function makePdfs({ checked, profile, bar }: Extract<Ask, { kind: "check" }>) {
    const ready = checked.filter(({ readiness }) => !readiness.blockers.length).map(({ quote }) => quote)
    if (!ready.length) return
    const ids = new Set(ready.map((quote) => quote.id))
    const made = await exclusive("Making PDFs…", ready, async () => {
      const { downloadQuotes } = await import("@/lib/quotes/download")
      await downloadQuotes(ready, profile, (index) => setWorking({ label: `PDF ${index + 1} of ${ready.length}…`, ids }))
      return true
    }).catch(() => false)
    if (made === false) return fail(`The PDF${ready.length === 1 ? "" : "s"} could not be created. Check your connection and try again.`, bar)
    if (!made) return
    const drafts = ready.filter((quote) => quote.status === "draft")
    toast.success(`${named(ready)} downloaded`, {
      description: drafts.length ? `Sending ${ready.length === 1 ? "it to the client? Mark it" : "them to clients? Mark them"} as sent so the list shows it.` : undefined,
      action: drafts.length ? { label: "Mark as sent", onClick: () => setStatus(drafts, "sent", bar) } : undefined,
      duration: drafts.length ? 10_000 : undefined
    })
  }

  function setStatus(quotes: QuoteRow[], status: QuoteStatus, bar: boolean) {
    const { changed, sends, unlocks } = statusChange(quotes, status)
    if (!changed.length) return void toast(`${quotes.length === 1 ? "It’s" : "They’re"} already ${QUOTE_STATUS_LABELS[status].toLowerCase()}`)
    if (sends.length) return void check("send", sends, changed.filter((quote) => quote.status !== "draft"), bar)
    if (unlocks.length) return setAsk({ kind: "draft", quotes: unlocks, bar })
    void giveStatus(changed, status, bar)
  }
  function remove(quotes: QuoteRow[], bar: boolean) {
    const drafts = quotes.filter((quote) => quote.status === "draft")
    if (!drafts.length) return void toast("Only drafts can be deleted", { description: "Move them back to draft first." })
    setAsk({ kind: "delete", quotes: drafts, kept: quotes.length - drafts.length, bar })
  }
  async function confirmDelete(quotes: QuoteRow[], bar: boolean) {
    const result = await save("Deleting…", quotes, (refs) => deleteQuotes(companyId, refs), bar, "deleted")
    if (!result?.done.length) return
    const deleted = result.done.map(({ before }) => before)
    for (const quote of deleted) posthog.capture("quote_deleted", { status: quote.status, source: "list" })
    toast.success(`${named(deleted)} deleted`)
  }
  /** A new revision, or a copy with its own number; opens it. */
  async function copy(quote: QuoteRow, as: "revision" | "duplicate") {
    const said = `The ${as === "revision" ? "revision" : "copy"} could not be created. Try again.`
    const result = await exclusive("Saving…", [quote], () => workspace.trackOperation(as === "revision" ? reviseQuote(companyId, quote.id) : createQuote(companyId, quote.id))).catch(() => ({ ok: false as const, message: said }))
    if (!result) return
    if (!result.ok) return void toast.error(result.message)
    if (as === "revision") posthog.capture("quote_revised", { revision: result.quote.revision, source: "list" })
    else posthog.capture("quote_created", { source: "duplicate" })
    toast.success(as === "revision" ? `Quote ${quoteLabel(result.quote)} created as a draft` : `Quote ${result.quote.number} created`)
    router.push(`/workspace/quotes/${result.quote.id}`)
  }

  const busy = working !== null
  const dialog =
    ask?.kind === "check" ? (
      <QuotesCheckDialog check={ask} busy={busy} onConfirm={() => void confirmCheck(ask)} onClose={() => setAsk(null)} />
    ) : ask ? (
      <Dialog open onOpenChange={(open) => !open && !busy && setAsk(null)}>
        <DialogContent showCloseButton={!busy}>
          <DialogHeader>
            <DialogTitle>{ask.kind === "draft" ? `Move ${inSentence(ask.quotes)} back to draft?` : `Delete ${inSentence(ask.quotes)}?`}</DialogTitle>
            <DialogDescription>
              {ask.kind === "draft"
                ? "Prices and lines unlock. Do this only if the client never received this version. If they did, create a revision so the original stays as sent."
                : `${ask.quotes.length === 1 ? "The quote and its lines are" : "The quotes and their lines are"} removed for everyone in this workspace. Earlier revisions stay, and numbers are not reused.`}
              {ask.kind === "delete" && ask.kept ? ` ${count(ask.kept)} you ticked ${ask.kept === 1 ? "is not a draft, so it stays" : "are not drafts, so they stay"}.` : ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAsk(null)} disabled={busy}>
              Cancel
            </Button>
            {ask.kind === "draft" ? (
              <Button onClick={() => void giveStatus(ask.quotes, "draft", ask.bar)} disabled={busy}>
                {busy ? <Spinner /> : null}
                Move to draft
              </Button>
            ) : (
              <Button variant="destructive" onClick={() => void confirmDelete(ask.quotes, ask.bar)} disabled={busy}>
                {busy ? <Spinner /> : null}
                Delete {ask.quotes.length === 1 ? "quote" : count(ask.quotes.length)}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    ) : null

  return {
    /** What is being saved, and which quotes it is for. */
    working,
    failure,
    setStatus,
    download: (quotes: QuoteRow[], bar: boolean) => void check("pdf", quotes, [], bar),
    remove,
    copy: (quote: QuoteRow, as: "revision" | "duplicate") => void copy(quote, as),
    dialog
  }
}
export type QuoteChangesState = ReturnType<typeof useQuoteChanges>
