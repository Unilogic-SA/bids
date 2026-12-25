"use client"
import type { ReactNode } from "react"
import { IconCheck } from "@tabler/icons-react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { STATUS_ITEM } from "@/components/workspace/status-menu"
import { QUOTE_STATUSES, type QuoteStatus } from "@/lib/quotes/types"
import { QuoteStatusLabel } from "./quote-status"

/** The statuses a quote can have, for one quote or several. */
export function QuoteStatusMenu({
  current,
  onPick,
  trigger,
  align = "start"
}: {
  /** The status shown as chosen, or null when several quotes differ. */
  current: QuoteStatus | null
  onPick: (status: QuoteStatus) => void
  trigger: ReactNode
  align?: "start" | "center" | "end"
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="w-44">
        {QUOTE_STATUSES.map((status) => (
          <DropdownMenuItem
            key={status}
            className={STATUS_ITEM}
            aria-current={status === current || undefined}
            onSelect={() => {
              if (status !== current) onPick(status)
            }}
          >
            <QuoteStatusLabel status={status} className="flex-1" />
            {status === current ? <IconCheck className="text-muted-foreground" /> : null}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
