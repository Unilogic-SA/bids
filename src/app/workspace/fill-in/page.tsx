import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { FillInPage } from "@/components/fill-in/fill-in-page"
import { PublicFooter } from "@/components/public-footer"

export const dynamic = "force-dynamic"
export const metadata: Metadata = {
  title: "Fill in",
  robots: { index: false, follow: false }
}
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function FillInRoute({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams
  const id = (name: string) => { const value = params[name]; return typeof value === "string" && ID.test(value) ? value : null }
  const bidId = id("bid"), fileId = id("file"), documentId = id("document")
  if (!bidId || !(fileId || documentId)) notFound()
  return <FillInPage bidId={bidId} fileId={fileId} documentId={documentId} footer={<PublicFooter />} />
}
