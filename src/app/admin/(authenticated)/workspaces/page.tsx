import type { Metadata } from "next"
import Link from "next/link"

import { SiteHeader } from "@/components/site-header"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { requireAdminSession } from "@/lib/admin/auth"
import { parsePage, parsePeopleQuery } from "@/lib/admin/people-rules"
import { listWorkspaces } from "@/lib/admin/workspaces"
import { WORKSPACES_PAGE_SIZE } from "@/lib/admin/workspaces-rules"
import { createServiceRoleClient } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Workspaces", robots: { index: false, follow: false, googleBot: { index: false, follow: false } } }

const dateFormat = new Intl.DateTimeFormat("en-ZA", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Johannesburg" })

export default async function AdminWorkspacesPage({ searchParams }: { searchParams: Promise<{ q?: string | string[]; page?: string | string[] }> }) {
  await requireAdminSession("/admin/workspaces")
  const params = await searchParams
  const query = parsePeopleQuery(params.q)
  const page = parsePage(params.page)
  const { workspaces, total, failed } = await listWorkspaces(createServiceRoleClient(), query, page)
  const pages = Math.max(1, Math.ceil(total / WORKSPACES_PAGE_SIZE))
  const pageHref = (n: number) => `/admin/workspaces?${new URLSearchParams({ ...(query ? { q: query } : {}), page: String(n) })}`

  return (
    <>
      <SiteHeader title="Workspaces" />
      <div className="flex flex-1 flex-col gap-4 px-4 py-6 lg:px-6">
        <div className="flex flex-col gap-1">
          <h2 className="text-2xl font-semibold tracking-tight">Workspaces</h2>
          <p className="text-sm text-muted-foreground">Every workspace, newest first. Search by name or the owner&apos;s email.</p>
        </div>
        <form method="get" role="search" className="flex max-w-xl flex-wrap items-center gap-2">
          <Input name="q" type="search" defaultValue={query} placeholder="Workspace name or owner email" aria-label="Workspace name or owner email" className="min-w-0 flex-1" />
          <Button type="submit">Search</Button>
          {query ? (
            <Button asChild variant="ghost">
              <Link href="/admin/workspaces">Clear</Link>
            </Button>
          ) : null}
        </form>
        {failed ? (
          <Alert variant="destructive">
            <AlertDescription>Workspaces couldn&apos;t be loaded. Refresh the page.</AlertDescription>
          </Alert>
        ) : workspaces.length === 0 ? (
          <p className="text-sm text-muted-foreground">{query ? "No workspace matches that search." : "No workspaces yet."}</p>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              {total === 1 ? "1 workspace" : `${total.toLocaleString("en-ZA")} workspaces`}
              {pages > 1 ? `, page ${page} of ${pages}` : ""}
            </p>
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Workspace</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead>People</TableHead>
                    <TableHead>Active bids</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {workspaces.map((workspace) => (
                    <TableRow key={workspace.id}>
                      <TableCell>
                        <Link href={`/admin/workspaces/${workspace.id}`} className="flex flex-col underline-offset-4 hover:underline">
                          <span className="font-medium">{workspace.name ?? "Unnamed workspace"}</span>
                          <span className="text-xs text-muted-foreground">{workspace.owner_email ?? "Owner has no email"}</span>
                        </Link>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {workspace.failed_invitation_count > 0 ? (
                            <Badge variant="destructive">{workspace.failed_invitation_count === 1 ? "1 invitation didn't send" : `${workspace.failed_invitation_count} invitations didn't send`}</Badge>
                          ) : null}
                          {workspace.quotes_enabled ? null : <Badge variant="outline">Quotes off</Badge>}
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{dateFormat.format(new Date(workspace.created_at))}</TableCell>
                      <TableCell className="tabular-nums">{workspace.member_count}</TableCell>
                      <TableCell className="tabular-nums">{workspace.bid_count}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {pages > 1 ? (
              <nav aria-label="Pages" className="flex gap-2">
                {page > 1 ? (
                  <Button asChild variant="outline">
                    <Link href={pageHref(page - 1)}>Previous</Link>
                  </Button>
                ) : null}
                {page < pages ? (
                  <Button asChild>
                    <Link href={pageHref(page + 1)}>Next</Link>
                  </Button>
                ) : null}
              </nav>
            ) : null}
          </>
        )}
      </div>
    </>
  )
}
