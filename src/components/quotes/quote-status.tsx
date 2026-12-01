import { cn } from "@/lib/utils"
import { QUOTE_STATUS_LABELS, type QuoteStatus } from "@/lib/quotes/types"

// Colour accompanies the label; every hue is a semantic token from globals.css.
const DOT: Record<QuoteStatus | "expired", string> = {
  draft: "bg-muted-foreground",
  sent: "bg-info",
  accepted: "bg-success",
  declined: "bg-destructive",
  expired: "bg-warning"
}

export function QuoteStatusLabel({ status, expired = false, className }: { status: QuoteStatus; expired?: boolean; className?: string }) {
  const key = expired ? "expired" : status
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-2", className)}>
      <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", DOT[key])} />
      <span>{expired ? "Expired" : QUOTE_STATUS_LABELS[status]}</span>
    </span>
  )
}
