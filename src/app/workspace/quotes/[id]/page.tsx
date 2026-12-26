import type { Metadata } from "next"
import { PublicFooter } from "@/components/public-footer"
import { notFound } from "next/navigation"
import { QuoteEditorPage } from "@/components/quotes/quote-editor"
export const dynamic = "force-dynamic"

const isQuoteId = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  return { title: isQuoteId(id) ? "Quote" : "Page not found", robots: { index: false, follow: false } }
}

export default async function QuoteRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!isQuoteId(id)) notFound()
  return (
    <>
      <QuoteEditorPage id={id} />
      <PublicFooter />
    </>
  )
}
