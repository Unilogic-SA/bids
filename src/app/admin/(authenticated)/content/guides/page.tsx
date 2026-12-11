import type { Metadata } from "next"
import Link from "next/link"

import { SiteHeader } from "@/components/site-header"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { requireAdminSession } from "@/lib/admin/auth"
import { guideRows, loadGuideDrafts, type GuideStatus } from "@/lib/content/guide-drafts"
import { GUIDES } from "@/lib/content/guides"
import { formatGuideDate } from "@/lib/tenders/guides"
import { createServiceRoleClient } from "@/lib/supabase/server"

import { NOINDEX } from "./shared"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Guides", robots: NOINDEX }

const STATUS: Record<GuideStatus, string> = {
  live: "Live",
  changed: "Changed since publish",
  new: "Draft",
  removing: "Comes off with next publish",
}

export default async function AdminGuidesPage() {
  await requireAdminSession("/admin/content/guides")
  const { drafts, failed } = await loadGuideDrafts(createServiceRoleClient())
  const rows = guideRows(GUIDES, drafts)

  return (
    <>
      <SiteHeader title="Guides" />
      <div className="flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-6 lg:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2 className="text-2xl font-semibold tracking-tight">Guides</h2>
            <p className="text-sm text-muted-foreground">Write and change guides here. They go live with the next publish.</p>
          </div>
          <Button asChild>
            <Link href="/admin/content/guides/new">New guide</Link>
          </Button>
        </div>
        {failed ? (
          <Alert variant="destructive">
            <AlertDescription>Saved drafts couldn&apos;t be loaded, so this list shows only what is live.</AlertDescription>
          </Alert>
        ) : null}
        <ul className="flex flex-col divide-y rounded-lg border">
          {rows.map((row) => (
            <li key={row.slug} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 flex-col gap-1">
                <p className="font-medium">{row.title}</p>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <Badge variant={row.status === "live" ? "secondary" : "outline"}>{row.publishing ? "Publishing" : STATUS[row.status]}</Badge>
                  <span>Updated {formatGuideDate(row.updatedAt.slice(0, 10))}</span>
                </div>
              </div>
              <Button asChild className="self-start sm:self-auto">
                <Link href={`/admin/content/guides/${row.slug}`}>Edit</Link>
              </Button>
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}
