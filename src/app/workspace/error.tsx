"use client"
import { useEffect } from "react"
import { posthog } from "@/lib/posthog"
import { PAGE_CONTAINER } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { reloadIfStaleDeployment } from "@/lib/stale-deployment"
export default function WorkspaceError({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => {
    // A tab left open across a deploy asks for chunks that no longer exist.
    if (reloadIfStaleDeployment(error)) return
    posthog.captureException(error)
  }, [error])
  return (
    <main className={cn(PAGE_CONTAINER, "py-8")}>
      <Alert>
        <AlertDescription>
          Your workspace could not be opened. Please retry.
          <Button size="sm" className="ml-3" onClick={reset}>
            Retry
          </Button>
        </AlertDescription>
      </Alert>
    </main>
  )
}
