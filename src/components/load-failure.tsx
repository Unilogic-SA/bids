import type { ReactNode } from "react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

/** What every list, card or page shows when it could not be loaded: what failed, in red, and one way to try again. */
export function LoadFailure({
  children,
  onRetry,
  className
}: {
  children: ReactNode
  onRetry?: () => void
  className?: string
}) {
  return (
    <Alert variant="destructive" className={className}>
      <AlertDescription className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span>{children}</span>
        {onRetry ? (
          <Button type="button" size="sm" onClick={onRetry}>
            Retry
          </Button>
        ) : null}
      </AlertDescription>
    </Alert>
  )
}
