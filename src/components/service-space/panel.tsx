import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

/** One part of the details beside a conversation. */
export function Panel({ title, action, children, className }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section aria-label={title} className={cn("flex flex-col gap-3 rounded-xl bg-card p-4 text-card-foreground ring-1 ring-border", className)}>
      <div className="flex min-h-6 items-center justify-between gap-2">
        <h2 className="font-heading text-base font-medium">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}
