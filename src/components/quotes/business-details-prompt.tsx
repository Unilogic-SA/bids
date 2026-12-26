"use client"

import { ActionPrompt } from "@/components/action-prompt"
import { useOpenSettings } from "@/components/app-shell/settings-context"
import { Button } from "@/components/ui/button"
import { useDismissed } from "@/hooks/use-dismissed"

/**
 * Shown on the quotes list and on an open quote until the business has a name.
 * "Not now" hides it in both; the check before a download still says so.
 */
export function BusinessDetailsPrompt({ companyId, owner }: { companyId: string; owner: boolean }) {
  const openSettings = useOpenSettings()
  const { dismissed, dismiss } = useDismissed(`openbids:business-details-prompt-dismissed:${companyId}`)
  if (dismissed) return null
  return (
    <ActionPrompt
      title="Add your business details"
      description={
        owner
          ? "Add your details and logo once, so every quote shows them."
          : "The workspace owner has not added the business details that appear on quotes yet."
      }
      action={
        owner ? (
          <Button size="sm" onClick={(event) => openSettings("quotes", event.currentTarget)}>
            Add details
          </Button>
        ) : null
      }
      dismiss={<Button size="sm" variant="ghost" onClick={dismiss}>Not now</Button>}
    />
  )
}
