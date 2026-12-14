import type { Metadata } from "next"
import Link from "next/link"
import { IconPlus } from "@tabler/icons-react"

import { ADMIN_LIST, ADMIN_ROW, AdminPage, AdminProblem } from "@/components/admin/parts"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { requireAdminSession } from "@/lib/admin/auth"
import { guideRows, loadGuideDrafts, type GuideStatus } from "@/lib/content/guide-drafts"
import { GUIDES } from "@/lib/content/guides"
import { createServiceRoleClient } from "@/lib/supabase/server"
import { formatGuideDate } from "@/lib/tenders/guides"
import { cn } from "@/lib/utils"

import { NOINDEX } from "./shared"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Guides", robots: NOINDEX }

const STATUS: Record<GuideStatus, string> = {
  live: "Live",
  changed: "Changes not live yet",
  new: "Draft",
  removing: "Comes off with next publish",
}

export default async function AdminGuidesPage() {
  await requireAdminSession("/admin/content/guides")
  const { drafts, failed } = await loadGuideDrafts(createServiceRoleClient())
  const rows = guideRows(GUIDES, drafts)

  return (
    <AdminPage
      title="Guides"
      description="Write and change guides here. They go live when you publish."
      actions={
        <Button asChild>
          <Link href="/admin/content/guides/new">
            <IconPlus data-icon="inline-start" />
            New guide
          </Link>
        </Button>
      }
    >
      {failed ? <AdminProblem>Saved drafts couldn&apos;t be loaded, so this list shows only what is live.</AdminProblem> : null}
      <ul className={ADMIN_LIST}>
        {rows.map((row) => (
          <li key={row.slug}>
            <Link href={`/admin/content/guides/${row.slug}`} className={cn(ADMIN_ROW, "flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4")}>
              <span className="grid min-w-0">
                <span className="text-sm font-medium">{row.title}</span>
                <span className="text-xs text-muted-foreground">Updated {formatGuideDate(row.updatedAt.slice(0, 10))}</span>
              </span>
              <Badge variant={row.status === "live" ? "secondary" : "outline"}>{row.publishing ? "Publishing" : STATUS[row.status]}</Badge>
            </Link>
          </li>
        ))}
      </ul>
    </AdminPage>
  )
}
