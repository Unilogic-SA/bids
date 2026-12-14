import type { Metadata } from "next"
import Link from "next/link"
import { IconBuilding } from "@tabler/icons-react"

import { ADMIN_LIST, ADMIN_ROW, AdminEmpty, AdminPage, AdminPager, AdminProblem, AdminSearch, withParams } from "@/components/admin/parts"
import { Badge } from "@/components/ui/badge"
import { requireAdminSession } from "@/lib/admin/auth"
import { parsePage, parsePeopleQuery } from "@/lib/admin/people-rules"
import { listWorkspaces } from "@/lib/admin/workspaces"
import { WORKSPACES_PAGE_SIZE } from "@/lib/admin/workspaces-rules"
import { createServiceRoleClient } from "@/lib/supabase/server"
import { cn } from "@/lib/utils"

import { NOINDEX } from "../content/guides/shared"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Workspaces", robots: NOINDEX }

const dateFormat = new Intl.DateTimeFormat("en-ZA", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Johannesburg" })
const count = (value: number, one: string, many: string) => `${value} ${value === 1 ? one : many}`

export default async function AdminWorkspacesPage({ searchParams }: { searchParams: Promise<{ q?: string | string[]; page?: string | string[] }> }) {
  await requireAdminSession("/admin/workspaces")
  const params = await searchParams
  const query = parsePeopleQuery(params.q)
  const page = parsePage(params.page)
  const { workspaces, total, failed } = await listWorkspaces(createServiceRoleClient(), query, page)

  return (
    <AdminPage title="Workspaces" description="Every workspace, newest first. You see counts only, never bids, quotes or to-dos.">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <AdminSearch action="/admin/workspaces" query={query} label="Search by name or owner's email" />
        {!failed && workspaces.length ? <p className="text-sm text-muted-foreground tabular-nums">{count(total, "workspace", "workspaces")}</p> : null}
      </div>
      {failed ? (
        <AdminProblem>Workspaces couldn&apos;t be loaded. Refresh the page.</AdminProblem>
      ) : workspaces.length === 0 ? (
        <AdminEmpty icon={IconBuilding} title={query ? "No matches" : "No workspaces yet"}>
          {query ? <>No workspace matches &ldquo;{query}&rdquo;.</> : null}
        </AdminEmpty>
      ) : (
        <>
          <ul className={ADMIN_LIST}>
            {workspaces.map((workspace) => (
              <li key={workspace.id}>
                <Link href={`/admin/workspaces/${workspace.id}`} className={cn(ADMIN_ROW, "grid gap-1 px-4 py-3 md:grid-cols-[minmax(0,1fr)_10rem_6rem_7rem] md:items-center md:gap-4")}>
                  <span className="grid min-w-0">
                    <span className="truncate text-sm font-semibold">{workspace.name ?? "Unnamed workspace"}</span>
                    <span className="truncate text-xs text-muted-foreground">{workspace.owner_email ?? "Owner has no email"}</span>
                    {workspace.failed_invitation_count > 0 || !workspace.quotes_enabled ? (
                      <span className="mt-1.5 flex flex-wrap gap-1.5">
                        {workspace.failed_invitation_count > 0 ? <Badge variant="destructive">{count(workspace.failed_invitation_count, "invitation", "invitations")} didn&apos;t send</Badge> : null}
                        {workspace.quotes_enabled ? null : <Badge variant="outline">Quotes off</Badge>}
                      </span>
                    ) : null}
                  </span>
                  <span className="flex flex-wrap gap-x-3 text-xs text-muted-foreground tabular-nums md:contents">
                    <span>Created {dateFormat.format(new Date(workspace.created_at))}</span>
                    <span>{count(workspace.member_count, "person", "people")}</span>
                    <span className="md:text-right">{count(workspace.bid_count, "active bid", "active bids")}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <AdminPager page={page} pages={Math.ceil(total / WORKSPACES_PAGE_SIZE)} href={(next) => withParams("/admin/workspaces", { q: query, page: next > 1 ? next : null })} />
        </>
      )}
    </AdminPage>
  )
}
