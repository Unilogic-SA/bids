import type { ReactNode } from "react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

/**
 * The one prompt style on list pages: a title, one line on why, then one blue
 * action and, where it can be put off, a ghost "Not now".
 */
export function ActionPrompt({
  title,
  description,
  action,
  dismiss
}: {
  title: ReactNode
  description: ReactNode
  action?: ReactNode
  dismiss?: ReactNode
}) {
  return (
    <Alert>
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        <p>{description}</p>
        {action || dismiss ? (
          <div className="mt-2 flex flex-wrap gap-2">
            {action}
            {dismiss}
          </div>
        ) : null}
      </AlertDescription>
    </Alert>
  )
}
