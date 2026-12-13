import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { requireAdminSession } from "@/lib/admin/auth"

import { NOINDEX } from "../content/guides/shared"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Not found", robots: NOINDEX }

/** An address that isn't a page here: stays in admin, with its own "nothing here" screen. */
export default async function AdminMissingPage() {
  await requireAdminSession("/admin")
  notFound()
}
