import type { Metadata } from "next"
import { PublicFooter } from "@/components/public-footer"
import { notFound } from "next/navigation"
import { QuoteEditorPage } from "@/components/quotes/quote-editor"
export const dynamic = "force-dynamic"
export const metadata: Metadata = {
  title: "Quote",
  robots: { index: false, follow: false }
}
export default async function QuoteRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) notFound()
  return (
    <>
      <QuoteEditorPage id={id} />
      <PublicFooter />
    </>
  )
}
