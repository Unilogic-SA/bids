import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { z } from "zod"

import { ADMIN_CARD, ADMIN_LIST, AdminFacts, AdminPage, AdminProblem, AdminSection } from "@/components/admin/parts"
import { RecentChanges } from "@/components/admin/recent-changes"
import { WorkspaceDetails, WorkspaceInvitations, WorkspacePeople } from "@/components/admin/workspace-admin"
import { requireAdminSession } from "@/lib/admin/auth"
import { logAdminView } from "@/lib/admin/guard"
import { listAdminEvents } from "@/lib/admin/log"
import { loadWorkspace } from "@/lib/admin/workspaces"
import { eventLabel } from "@/lib/admin/workspaces-rules"
import { createServiceRoleClient } from "@/lib/supabase/server"
import { cn } from "@/lib/utils"

import { NOINDEX } from "../../content/guides/shared"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Workspace", robots: NOINDEX }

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
  const trail = (name: string) => [
    { name: "Workspaces", path: "/admin/workspaces" },
    { name, path: `/admin/workspaces/${id}` },
  ]

  if (!workspace)
    return (
      <AdminPage title="Workspace" trail={trail("Workspace")}>
        <AdminProblem>This workspace couldn&apos;t be loaded. Refresh the page.</AdminProblem>
      </AdminPage>
    )

  const { counts } = workspace
  const name = workspace.name ?? "Unnamed workspace"

  return (
    <AdminPage title={name} trail={trail(name)} description={`Created ${dateFormat.format(new Date(workspace.created_at))}. You see counts only, never bids, quotes or to-dos.`}>
      <div className="grid items-start gap-x-6 gap-y-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-8">
          <WorkspacePeople workspace={workspace} />
          <WorkspaceInvitations workspace={workspace} />
          <RecentChanges log={log} targetType="workspace" targetId={id} />
        </div>
        <div className="flex min-w-0 flex-col gap-8">
          <AdminSection title="In this workspace">
            <div className={cn(ADMIN_CARD, "p-4")}>
              <AdminFacts
                className="sm:grid-cols-3 lg:grid-cols-2"
                facts={[
                  { label: "Active bids", value: counts.bids_active },
                  { label: "Submitted", value: counts.bids_submitted },
                  { label: "Archived", value: counts.bids_archived },
                  { label: "Open to-dos", value: counts.todos_open },
                  { label: "Done to-dos", value: counts.todos_done },
                  { label: "Quotes sent", value: `${counts.quotes_sent} of ${counts.quotes}` },
                ]}
              />
            </div>
          </AdminSection>
          <WorkspaceDetails workspace={workspace} />
          <AdminSection title="Recent notifications">
            {workspace.events.length === 0 ? (
              <p className="text-sm text-muted-foreground">None yet.</p>
            ) : (
              <ul className={ADMIN_LIST}>
                {workspace.events.map((event, index) => (
                  <li key={`${event.detected_at}-${index}`} className="flex flex-wrap items-center justify-between gap-x-3 px-4 py-2.5 text-sm">
                    <span>{eventLabel(event.kind)}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">{timeFormat.format(new Date(event.detected_at))}</span>
                  </li>
                ))}
              </ul>
            )}
          </AdminSection>
        </div>
      </div>
    </AdminPage>
  )
}
