
import type { Look } from "@/lib/workspace/statuses"
import { cn } from "@/lib/utils"
import { QUOTE_STATUS_LABELS, type QuoteStatus } from "@/lib/quotes/types"

type QuoteState = QuoteStatus | "expired"

// Colour accompanies the label; every hue is a semantic token from globals.css,
// matching the bid stage pills: sent waits on the client like "Ready to
// submit" (info), accepted is done (success), declined and expired are lost
// or past due (destructive).
const STYLES: Record<QuoteState, { pill: string; dot: string }> = {
  draft: { pill: "bg-muted text-muted-foreground", dot: "bg-muted-foreground" },
  sent: { pill: "bg-info-subtle text-info", dot: "bg-info" },
  accepted: { pill: "bg-success-subtle text-success", dot: "bg-success" },
  declined: { pill: "bg-destructive/10 text-destructive", dot: "bg-destructive" },
  expired: { pill: "bg-destructive/10 text-destructive", dot: "bg-destructive" }
}

const label = (status: QuoteStatus, expired: boolean) => (expired ? "Expired" : QUOTE_STATUS_LABELS[status])

/** A dot and the label, for menus and dense rows. */
export function QuoteStatusLabel({ status, expired = false, className }: { status: QuoteStatus; expired?: boolean; className?: string }) {
  const key = expired ? "expired" : status
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-2", className)}>
      <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", STYLES[key].dot)} />
      <span>{label(status, expired)}</span>
    </span>
  )
}

/** The quote's state as a filled pill, beside its title and in lists. */
export function QuoteStatusBadge({ status, expired = false, className }: { status: QuoteStatus; expired?: boolean; className?: string }) {
  const key = expired ? "expired" : status
  return (
    <span className={cn("inline-flex h-(--control-xs) shrink-0 items-center gap-1.5 rounded-md px-2 text-xs font-medium", STYLES[key].pill, className)}>
      <span aria-hidden="true" className={cn("size-2 rounded-full", STYLES[key].dot)} />
      {label(status, expired)}
    </span>
  )
}

const COLORS: Record<QuoteState, Look["color"]> = { draft: "gray", sent: "teal", accepted: "green", declined: "red", expired: "red" }
/** The quote's state for the pill that opens a menu, the same one bids have. */
export const quoteLook = (status: QuoteStatus, expired = false): Look => ({ label: label(status, expired), color: COLORS[expired ? "expired" : status] })
