import type { ClosingTone } from "@/lib/tenders/presentation"
import { cn } from "@/lib/utils"

// One tinted tag per tender that says its status and time left, with a coloured
// leading edge. Tone comes from formatTenderStatusTag, so colour is decided once.
const TONE_CLASS: Record<ClosingTone, string> = {
  open: "border-success bg-success-subtle text-success",
  soon: "border-warning bg-warning-subtle text-warning",
  urgent: "border-destructive bg-destructive/10 text-destructive dark:bg-destructive/20",
  closed: "border-muted-foreground/50 bg-muted text-muted-foreground",
  none: "border-muted-foreground/50 bg-muted text-muted-foreground",
}

export function TenderStatusTag({
  tone,
  label,
  className,
}: {
  tone: ClosingTone
  label: string
  className?: string
}) {
  return (
    <span
      data-tone={tone}
      className={cn(
        "inline-flex h-6 w-fit shrink-0 items-center rounded-[0.3rem] border-l-[3px] px-2 text-xs font-medium whitespace-nowrap",
        TONE_CLASS[tone],
        className
      )}
    >
      {label}
    </span>
  )
}
