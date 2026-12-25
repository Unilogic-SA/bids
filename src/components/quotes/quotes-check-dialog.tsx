"use client"
import Link from "next/link"
import { IconAlertTriangle, IconCircleCheck, IconCircleX } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"
import { listLabels, sharedWarnings, type CheckedQuote } from "@/lib/quotes/bulk"
import { quoteLabel } from "@/lib/quotes/presentation"

export type QuotesCheck = {
  intent: "send" | "pdf"
  checked: CheckedQuote[]
  /** Going ahead without a check: quotes the client already has. */
  settled: number
  /** Changed or deleted by someone else since the list was read. */
  gone: number
}

const quotes = (count: number) => `${count} quote${count === 1 ? "" : "s"}`

/**
 * The editor's check before a quote reaches the client, for the quotes picked in
 * the list. Ones with something missing are left out; warnings can be accepted.
 */
export function QuotesCheckDialog({ check, busy, onConfirm, onClose }: { check: QuotesCheck; busy: boolean; onConfirm: () => void; onClose: () => void }) {
  const { intent, checked, settled, gone } = check
  const send = intent === "send"
  const blocked = checked.filter(({ readiness }) => readiness.blockers.length)
  const ready = checked.filter(({ readiness }) => !readiness.blockers.length)
  const warnings = sharedWarnings(ready)
  const going = ready.length + settled
  const one = checked.length + settled === 1
  const name = one && checked.length ? `quote ${quoteLabel(checked[0].quote)}` : quotes(going)
  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="sm:max-w-md" showCloseButton={!busy}>
        <DialogHeader>
          <DialogTitle>{!going ? (one ? `Quote ${quoteLabel(checked[0].quote)} is not ready yet` : checked.length ? "These quotes are not ready yet" : "Those quotes have changed") : send ? `Mark ${name} as sent?` : `Download ${name}?`}</DialogTitle>
          <DialogDescription>
            {!going
              ? checked.length
                ? "Fix these first, so the client gets a complete quote."
                : "Someone else just changed or deleted them. The list is up to date again."
              : send
                ? "Sending locks the prices and lines, so they stay as the client has them. To change them later, create a revision."
                : "Check these before they go to the client."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {blocked.length ? (
            <section className="space-y-2">
              {going ? <h3 className="font-medium">{send ? `Not ready, so ${blocked.length === 1 ? "it stays a draft" : "they stay drafts"}` : "Not ready, so left out"}</h3> : null}
              <ul className="space-y-2">
                {blocked.map(({ quote, readiness }) => (
                  <li key={quote.id} className="flex items-start gap-2">
                    <IconCircleX className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
                    <span className="min-w-0 wrap-anywhere">
                      {one ? null : (
                        <Link href={`/workspace/quotes/${quote.id}`} className="rounded-sm font-medium underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                          Quote {quoteLabel(quote)}
                        </Link>
                      )}{" "}
                      {readiness.blockers.map((issue) => issue.message).join(" ")}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {warnings.length ? (
            <section className="space-y-2">
              {blocked.length ? <h3 className="font-medium">Worth a second look</h3> : null}
              <ul className="space-y-2">
                {warnings.map(({ message, labels }) => (
                  <li key={message} className="flex items-start gap-2">
                    <IconAlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
                    <span className="min-w-0 wrap-anywhere">
                      {message}
                      {ready.length > 1 ? <span className="text-muted-foreground"> {labels.length === ready.length ? "On all of them." : `On ${listLabels(labels)}.`}</span> : null}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : ready.length && !blocked.length ? (
            <p className="flex items-start gap-2">
              <IconCircleCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
              Client, lines, margins and VAT details all check out.
            </p>
          ) : null}
          {gone && going + blocked.length ? <p className="text-muted-foreground">{quotes(gone)} changed while you were here, so {gone === 1 ? "it is" : "they are"} left out.</p> : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            {going ? "Cancel" : "Close"}
          </Button>
          {going ? (
            <Button onClick={onConfirm} disabled={busy}>
              {busy ? <Spinner /> : null}
              {send ? `Mark${one ? "" : ` ${going}`} as sent` : one ? "Download PDF" : `Download ${going} PDF${going === 1 ? "" : "s"}`}
              {warnings.length ? " anyway" : ""}
            </Button>
          ) : checked.length === 1 ? (
            <Button asChild>
              <Link href={`/workspace/quotes/${checked[0].quote.id}`}>Open quote</Link>
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
