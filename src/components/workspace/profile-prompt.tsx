"use client"

// The gentle "later" half of email-only sign-up: accounts start with just an
// email, so ask for a name once the visitor is already in their workspace.
import { useState, useSyncExternalStore } from "react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { useAccount } from "@/components/account/account-provider"
import { useOpenSettings } from "@/components/app-shell/settings-context"

const key = (userId: string) => `openbids:profile-prompt-dismissed:${userId}`
const subscribe = (notify: () => void) => {
  window.addEventListener("storage", notify)
  return () => window.removeEventListener("storage", notify)
}
function readDismissed(userId: string | null) {
  if (!userId) return true
  try { return window.localStorage.getItem(key(userId)) === "1" } catch { return false }
}

export function ProfilePrompt() {
  const { account } = useAccount()
  const openSettings = useOpenSettings()
  const userId = account.status === "signed-in" ? account.user.id : null
  const stored = useSyncExternalStore(subscribe, () => readDismissed(userId), () => true)
  const [dismissed, setDismissed] = useState(false)
  if (account.status !== "signed-in" || account.profile.displayName || stored || dismissed) return null
  function dismiss() {
    setDismissed(true)
    try { window.localStorage.setItem(key(account.status === "signed-in" ? account.user.id : ""), "1") } catch { /* Hidden for this visit only. */ }
  }
  return (
    <Alert>
      <AlertTitle>Add your name</AlertTitle>
      <AlertDescription>
        <p>Teammates see it on bids, quotes and activity. It takes a few seconds.</p>
        <div className="mt-2 flex gap-2">
          <Button size="sm" onClick={(event) => openSettings("profile", event.currentTarget)}>Add name</Button>
          <Button size="sm" variant="ghost" onClick={dismiss}>Not now</Button>
        </div>
      </AlertDescription>
    </Alert>
  )
}
