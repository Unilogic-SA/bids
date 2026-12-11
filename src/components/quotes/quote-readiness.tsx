"use client"
import { IconAlertTriangle, IconCircleCheck, IconCircleX } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { useOpenSettings } from "@/components/app-shell/settings-context"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"
import type { Readiness } from "@/lib/quotes/readiness"

export type ReadinessIntent = "send" | "pdf"

/**
 * The check before a quote reaches the client. Blockers must be fixed first;
 * warnings can be accepted. "send" also explains that sending locks the quote.
 */
export function ReadinessDialog({
  intent,
  label,
  readiness,
  busy,
  onConfirm,
  onClose
}: {
  intent: ReadinessIntent | null
  label: string
  readiness: Readiness
  busy: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  const openSettings = useOpenSettings()
  const blocked = readiness.blockers.length > 0
  const clean = !blocked && readiness.warnings.length === 0
  const send = intent === "send"
  return (
    <Dialog open={intent !== null} onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {blocked ? `Quote ${label} is not ready yet` : send ? `Mark quote ${label} as sent?` : `Download quote ${label}?`}
          </DialogTitle>
          <DialogDescription>
            {blocked
              ? "Fix these first, so the client gets a complete quote."
              : send
                ? "Sending locks the prices and lines, so they stay as the client has them. To change them later, create a revision."
                : "Check these before the PDF goes to the client."}
          </DialogDescription>
        </DialogHeader>
        <ul className="space-y-2 text-sm">
          {readiness.blockers.map((issue) => (
            <li key={issue.id} className="flex items-start gap-2">
              <IconCircleX className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
              <span>{issue.message}</span>
            </li>
          ))}
          {readiness.warnings.map((issue) => (
            <li key={issue.id} className="flex items-start gap-2">
              <IconAlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
              <span>
                {issue.message}
                {issue.id === "vat-number" || issue.id === "business" ? (
                  <>
                    {" "}
                    <Button variant="link" className="h-auto max-md:h-auto p-0 text-sm font-medium text-foreground underline underline-offset-4" onClick={() => {
                        onClose()
                        openSettings("quotes", null)
                      }}>
                      Quote settings
                    </Button>
                  </>
                ) : null}
              </span>
            </li>
          ))}
          {clean ? (
            <li className="flex items-start gap-2">
              <IconCircleCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
              <span>Client, lines, margins and VAT details all check out.</span>
            </li>
          ) : null}
        </ul>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            {blocked ? "Back to the quote" : "Cancel"}
          </Button>
          {blocked ? null : (
            <Button onClick={onConfirm} disabled={busy}>
              {busy ? <Spinner /> : null}
              {send ? (readiness.warnings.length ? "Mark as sent anyway" : "Mark as sent") : readiness.warnings.length ? "Download anyway" : "Download PDF"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
