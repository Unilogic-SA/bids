import { Badge } from "@/components/ui/badge"
import type { ClosingTone } from "@/lib/tenders/presentation"
import { cn } from "@/lib/utils"

// One status-and-time badge per tender. Tone comes from formatTenderStatusTag,
// so urgency colour is decided once.
export function TenderStatusTag({
  tone,
  label,
  className,
}: {
  tone: ClosingTone
  label: string
  className?: string
}) {
  const variant = tone === "urgent" ? "destructive" : tone === "open" ? "outline" : "secondary"
  return (
    <Badge
      data-tone={tone}
      variant={variant}
      className={cn(tone === "soon" && "bg-warning-subtle text-warning", className)}
    >
      {label}
    </Badge>
  )
}
