"use client"

import { useEffect } from "react"
import { IconAlertTriangle } from "@tabler/icons-react"
import { posthog } from "@/lib/posthog"

import { Button } from "@/components/ui/button"
import { reloadIfStaleDeployment } from "@/lib/stale-deployment"

export default function GlobalError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string }
  unstable_retry: () => void
}) {
  useEffect(() => {
    // A tab left open across a deploy asks for chunks that no longer exist;
    // loading the page again picks up the current build.
    if (reloadIfStaleDeployment(error)) return
    posthog.captureException(error)
    console.error(error)
  }, [error])

  return (
    <html lang="en">
      <body>
        <main className="mx-auto flex min-h-screen w-full max-w-3xl items-center px-4 py-10 font-sans md:px-6">
          <section className="flex w-full flex-col items-center gap-4 rounded-xl border border-dashed p-6 text-center">
            <div className="flex size-8 items-center justify-center rounded-lg bg-muted text-foreground">
              <IconAlertTriangle />
            </div>
            <div className="grid max-w-sm gap-2">
              <h1 className="font-heading text-base font-medium">
                Something went wrong
              </h1>
              <p className="text-sm/relaxed text-muted-foreground">
                The app hit an unexpected error. Try again to reload the page.
              </p>
            </div>
            <Button onClick={() => unstable_retry()}>Try again</Button>
          </section>
        </main>
      </body>
    </html>
  )
}
