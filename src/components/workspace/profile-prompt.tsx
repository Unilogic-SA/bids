"use client"

// The gentle "later" half of email-only sign-up: accounts start with just an
// email, so ask for a name once the visitor is already in their workspace.
import { ActionPrompt } from "@/components/action-prompt"
import { Button } from "@/components/ui/button"
import { useAccount } from "@/components/account/account-provider"
import { useOpenSettings } from "@/components/app-shell/settings-context"
import { useDismissed } from "@/hooks/use-dismissed"

export function ProfilePrompt() {
  const { account } = useAccount()
  const openSettings = useOpenSettings()
  const { dismissed, dismiss } = useDismissed(
    account.status === "signed-in" ? `openbids:profile-prompt-dismissed:${account.user.id}` : null
  )
  if (account.status !== "signed-in" || account.profile.displayName || dismissed) return null
  return (
    <ActionPrompt
      title="Add your name"
      description="Teammates see it on bids, quotes and activity. It takes a few seconds."
      action={<Button size="sm" onClick={(event) => openSettings("profile", event.currentTarget)}>Add name</Button>}
      dismiss={<Button size="sm" variant="ghost" onClick={dismiss}>Not now</Button>}
    />
  )
}
