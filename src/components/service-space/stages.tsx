import { IconCheck, IconX } from "@tabler/icons-react"

import { SERVICE_STAGES, stageIndex } from "@/lib/services/status"
import { cn } from "@/lib/utils"

/** Where the request stands on its way from request to done. */
export function ServiceStages({ status, quoteAccepted, className }: { status: string; quoteAccepted: boolean; className?: string }) {
  const current = stageIndex(status, quoteAccepted)
  const closed = status === "closed"
  const last = SERVICE_STAGES.length - 1
  return (
    <ol aria-label="Progress" className={cn("flex", className)}>
      {SERVICE_STAGES.map((stage, index) => {
        const done = index < current || (status === "done" && index === last)
        const here = index === current && !done
        const name = closed && index === last ? "Closed" : stage
        return (
          <li key={stage} aria-current={index === current ? "step" : undefined} className="relative flex min-w-0 flex-1 flex-col items-center gap-1.5">
            {index > 0 ? (
              <span aria-hidden="true" className={cn("absolute top-3 right-1/2 left-[-50%] h-px", index <= current && !closed ? "bg-primary" : "bg-border")} />
            ) : null}
            <span
              aria-hidden="true"
              className={cn(
                // Above the line to the next step, which is drawn after it.
                "relative z-1 flex size-6 items-center justify-center rounded-full border bg-card text-xs font-medium tabular-nums [&_svg]:size-3.5",
                done && !closed && "border-primary bg-primary text-primary-foreground",
                here && !closed && "border-primary text-primary ring-3 ring-primary/15",
                (closed || (!done && !here)) && "text-muted-foreground"
              )}
            >
              {closed && index === last ? <IconX /> : done ? <IconCheck stroke={2.5} /> : index + 1}
            </span>
            <span className={cn("text-center text-xs", index === current ? "font-medium" : "text-muted-foreground")}>
              {name}
              {done ? <span className="sr-only"> (done)</span> : null}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
