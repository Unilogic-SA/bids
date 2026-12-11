"use client"

import { useEffect } from "react"
import Link from "next/link"
import { IconAlertTriangle } from "@tabler/icons-react"
import { posthog } from "@/lib/posthog"

import { Button } from "@/components/ui/button"
import { reloadIfStaleDeployment } from "@/lib/stale-deployment"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"

export default function Error({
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
    <main className="mx-auto flex min-h-screen w-full max-w-3xl items-center px-4 py-10 md:px-6">
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <IconAlertTriangle />
          </EmptyMedia>
          <EmptyTitle>Something went wrong</EmptyTitle>
          <EmptyDescription>
            We could not load this page. Try again or return to the tender
            listing.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent className="flex-row justify-center">
          <Button onClick={() => unstable_retry()}>Try again</Button>
          <Button asChild variant="outline">
            <Link href="/">Browse tenders</Link>
          </Button>
        </EmptyContent>
      </Empty>
    </main>
  )
}
