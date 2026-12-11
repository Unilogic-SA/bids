"use client"
import { useEffect } from "react"
import { posthog } from "@/lib/posthog"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { reloadIfStaleDeployment } from "@/lib/stale-deployment"
export default function WorkspaceError({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => {
    // A tab left open across a deploy asks for chunks that no longer exist.
    if (reloadIfStaleDeployment(error)) return
    posthog.captureException(error)
  }, [error])
  return (
    <main className="mx-auto w-full px-4 py-6">
      <Alert>
        <AlertDescription>
          Your workspace could not be opened. Please retry.
          <Button size="sm" variant="outline" className="ml-3" onClick={reset}>
            Retry
          </Button>
        </AlertDescription>
      </Alert>
    </main>
  )
}
