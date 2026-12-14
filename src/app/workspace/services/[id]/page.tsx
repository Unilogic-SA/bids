import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { z } from "zod"

import { CustomerSpace } from "@/components/service-space/customer-space"

export const metadata: Metadata = {
  title: "Your request",
  robots: { index: false, follow: false },
}

/** The address holds only an id; who may see what is behind it is decided by the API. */
export default async function ServiceSpacePage({ params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id)
  if (!id.success) notFound()
  return <CustomerSpace requestId={id.data} />
}
