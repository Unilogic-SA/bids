import type { ReactNode } from "react"

import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { cn } from "@/lib/utils"

/** What a whole list or page shows when it has nothing in it: plain, left-aligned text where the list would be, and the next step. */
export function ListEmpty({
  title,
  description,
  children,
  className
}: {
  title: ReactNode
  description?: ReactNode
  /** The next step, as a small button. */
  children?: ReactNode
  className?: string
}) {
  return (
    <Empty className={cn("items-start justify-start gap-3 px-0 py-8 text-left", className)}>
      <EmptyHeader className="max-w-md items-start">
        <EmptyTitle>{title}</EmptyTitle>
        {description ? <EmptyDescription>{description}</EmptyDescription> : null}
      </EmptyHeader>
      {children ? <EmptyContent className="flex-row flex-wrap items-start">{children}</EmptyContent> : null}
    </Empty>
  )
}

/** What a section inside a card or dialog shows when it has nothing in it: one grey line, and its next step if it has one. */
export function SectionEmpty({ children, action, className }: { children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-start gap-3", className)}>
      <p className="text-sm text-muted-foreground">{children}</p>
      {action}
    </div>
  )
}
