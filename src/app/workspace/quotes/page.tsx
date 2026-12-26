import type { Metadata } from "next"
import { PublicFooter } from "@/components/public-footer"
import { Suspense } from "react"
import { QuotesListPage } from "@/components/quotes/quotes-list"
import { QuotesSkeleton } from "@/components/quotes/quotes-shell"
export const dynamic = "force-dynamic"
export const metadata: Metadata = {
  title: "Quotes",
  robots: { index: false, follow: false }
}
export default function QuotesPage() {
  return (
    <>
      <Suspense fallback={<QuotesSkeleton />}>
        <QuotesListPage />
      </Suspense>
      <PublicFooter />
    </>
  )
}
