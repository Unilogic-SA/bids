import { statusLabel, statusTone, type ServiceSide, type StatusTone } from "@/lib/services/status"
import { cn } from "@/lib/utils"

// The same filled pill as quotes and bid stages (quote-status.tsx); the colour only backs up the label.
const TONES: Record<StatusTone, { pill: string; dot: string }> = {
  muted: { pill: "bg-muted text-muted-foreground", dot: "bg-muted-foreground" },
  info: { pill: "bg-info-subtle text-info", dot: "bg-info" },
  warning: { pill: "bg-warning-subtle text-warning", dot: "bg-warning" },
  success: { pill: "bg-success-subtle text-success", dot: "bg-success" },
}

export function ServiceStatusBadge({ status, side, className }: { status: string; side: ServiceSide; className?: string }) {
  const tone = TONES[statusTone(status)]
  return (
    <span className={cn("inline-flex h-(--control-xs) shrink-0 items-center gap-1.5 rounded-md px-2 text-xs font-medium whitespace-nowrap", tone.pill, className)}>
      <span aria-hidden="true" className={cn("size-2 rounded-full", tone.dot)} />
      {statusLabel(status, side)}
    </span>
  )
}
