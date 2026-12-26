import Link from "next/link"
import { Suspense } from "react"

import { NotFoundPanel } from "@/components/not-found-panel"
import { TenderListingReturnButton } from "@/components/tender-listing-return-link"
import { Button } from "@/components/ui/button"

export function TenderNotFound() {
  return (
    <NotFoundPanel
      title="Tender not found"
      description="This tender may have been removed, closed, or is no longer available from the current data source."
      action={
        <Suspense
          fallback={
            <Button asChild size="sm">
              <Link href="/">Discover tenders</Link>
            </Button>
          }
        >
          <TenderListingReturnButton />
        </Suspense>
      }
    />
  )
}
