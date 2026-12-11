import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { z } from "zod"

import { WorkspaceAdminPanel } from "@/components/admin/workspace-admin"
import { SiteHeader } from "@/components/site-header"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { requireAdminSession } from "@/lib/admin/auth"
import { listAdminEvents } from "@/lib/admin/log"
import { logAdminView } from "@/lib/admin/guard"
import { adminActionLabel, adminLogHrefForTarget } from "@/lib/admin/log-links"
import { loadWorkspace } from "@/lib/admin/workspaces"
import { eventLabel } from "@/lib/admin/workspaces-rules"
import { createServiceRoleClient } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Workspace", robots: { index: false, follow: false, googleBot: { index: false, follow: false } } }

const dateFormat = new Intl.DateTimeFormat("en-ZA", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Johannesburg" })
const timeFormat = new Intl.DateTimeFormat("en-ZA", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Johannesburg" })

export default async function AdminWorkspacePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()
  await requireAdminSession(`/admin/workspaces/${id}`)
  const [{ workspace, failed }, log] = await Promise.all([loadWorkspace(createServiceRoleClient(), id), listAdminEvents({ targetType: "workspace", targetId: id })])
  if (!workspace && !failed) notFound()
  // Opening an account or workspace shows the customer's content: record it.
  if (workspace) await logAdminView("workspace", id)

  if (!workspace) {
    return (
      <>
        <SiteHeader title="Workspace" />
        <div className="px-4 py-6 lg:px-6">
          <Alert variant="destructive">
            <AlertDescription>This workspace couldn&apos;t be loaded. Refresh the page.</AlertDescription>
          </Alert>
        </div>
      </>
    )
  }

  const { counts } = workspace
  const facts = [
    { label: "Active bids", value: counts.bids_active },
    { label: "Submitted", value: counts.bids_submitted },
    { label: "Archived", value: counts.bids_archived },
    { label: "Open to-dos", value: counts.todos_open },
    { label: "Done to-dos", value: counts.todos_done },
    { label: "Quotes sent", value: `${counts.quotes_sent} of ${counts.quotes}` },
  ]

  return (
    <>
      <SiteHeader title="Workspace" />
      <div className="flex w-full max-w-4xl flex-1 flex-col gap-8 px-4 py-6 lg:px-6">
        <div className="flex flex-col gap-1">
          <Link href="/admin/workspaces" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
            Workspaces
          </Link>
          <h2 className="text-2xl font-semibold tracking-tight">{workspace.name ?? "Unnamed workspace"}</h2>
          <p className="text-sm text-muted-foreground">Created {dateFormat.format(new Date(workspace.created_at))}. Admin sees counts only, never bid, quote or to-do content.</p>
        </div>

        <dl className="grid grid-cols-2 gap-x-8 gap-y-3 text-sm sm:grid-cols-3">
          {facts.map((fact) => (
            <div key={fact.label}>
              <dt className="text-muted-foreground">{fact.label}</dt>
              <dd className="tabular-nums">{fact.value}</dd>
            </div>
          ))}
        </dl>

        <WorkspaceAdminPanel workspace={workspace} />

        <section className="flex flex-col gap-2">
          <h3 className="text-lg font-semibold">Recent notifications</h3>
          {workspace.events.length === 0 ? (
            <p className="text-sm text-muted-foreground">No notifications yet.</p>
          ) : (
            <ul className="divide-y rounded-lg border text-sm">
              {workspace.events.map((event, index) => (
                <li key={`${event.detected_at}-${index}`} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <span>{eventLabel(event.kind)}</span>
                  <span className="tabular-nums text-muted-foreground">{timeFormat.format(new Date(event.detected_at))}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="flex flex-col gap-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-lg font-semibold">Admin changes</h3>
            <Link href={adminLogHrefForTarget("workspace", id)} className="text-sm underline-offset-4 hover:underline">
              Open in the log
            </Link>
          </div>
          {log.failed ? (
            <p className="text-sm text-muted-foreground">The log couldn&apos;t be loaded.</p>
          ) : log.events.length === 0 ? (
            <p className="text-sm text-muted-foreground">No admin changes to this workspace.</p>
          ) : (
            <ul className="divide-y rounded-lg border text-sm">
              {log.events.map((event) => (
                <li key={event.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <span>
                    {adminActionLabel(event.action)}
                    {event.outcome === "failed" ? " (failed)" : ""}
                  </span>
                  <span className="tabular-nums text-muted-foreground">{timeFormat.format(new Date(event.createdAt))}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}
