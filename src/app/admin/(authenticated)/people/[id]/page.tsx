import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { z } from "zod"

import { UserAvatar } from "@/components/account/user-avatar"
import { ADMIN_CARD, ADMIN_LIST, ADMIN_ROW, AdminFacts, AdminPage, AdminProblem, AdminSection } from "@/components/admin/parts"
import { PersonActions } from "@/components/admin/person-actions"
import { RecentChanges } from "@/components/admin/recent-changes"
import { ServiceStatusBadge } from "@/components/service-space/status-badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { requireAdminSession } from "@/lib/admin/auth"
import { logAdminView } from "@/lib/admin/guard"
import { listAdminEvents } from "@/lib/admin/log"
import { lastSuspendReason, loadPerson } from "@/lib/admin/people"
import { isSuspended, signInMethodLabel, suspendProblem } from "@/lib/admin/people-rules"
import { serviceName } from "@/lib/services/catalogue"
import { createServiceRoleClient } from "@/lib/supabase/server"
import { cn } from "@/lib/utils"

import { NOINDEX } from "../../content/guides/shared"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Person", robots: NOINDEX }

const dateFormat = new Intl.DateTimeFormat("en-ZA", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Johannesburg" })
const formatDate = (value: string | null) => (value ? dateFormat.format(new Date(value)) : "Never")

export default async function AdminPersonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()
  const session = await requireAdminSession(`/admin/people/${id}`)
  const service = createServiceRoleClient()
  const [{ person, failed }, log] = await Promise.all([loadPerson(service, id), listAdminEvents({ targetType: "person", targetId: id })])
  if (!person && !failed) notFound()
  // Opening an account or workspace shows the customer's content: record it.
  if (person) await logAdminView("person", id)
  const trail = (name: string) => [
    { name: "People", path: "/admin/people" },
    { name, path: `/admin/people/${id}` },
  ]

  if (!person)
    return (
      <AdminPage title="Person" trail={trail("Person")}>
        <AdminProblem>This account couldn&apos;t be loaded. Refresh the page.</AdminProblem>
      </AdminPage>
    )

  const suspended = isSuspended(person.banned_until)
  const reason = suspended ? await lastSuspendReason(service, id) : null
  const cantSuspend = suspendProblem({ actorId: session.user.id, targetId: id, targetIsAdmin: person.is_admin })
  const name = person.display_name ?? person.email ?? "Account"

  return (
    <AdminPage
      trail={trail(name)}
      title={
        <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <UserAvatar name={name} className="size-9 text-base" fallbackClassName="text-xs" />
          <span className="min-w-0 wrap-anywhere">{name}</span>
          {suspended ? <Badge variant="destructive">Suspended</Badge> : null}
          {person.is_admin ? <Badge variant="secondary">Admin</Badge> : null}
        </span>
      }
      description={person.display_name ? person.email : undefined}
    >
      {suspended ? (
        <Alert>
          <AlertDescription>This account can&apos;t sign in.{reason ? ` Reason: ${reason}` : ""}</AlertDescription>
        </Alert>
      ) : null}
      <div className="grid items-start gap-x-6 gap-y-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-8">
          <AdminSection title="Service requests">
            {person.requests.length === 0 ? (
              <p className="text-sm text-muted-foreground">They haven&apos;t asked for a service.</p>
            ) : (
              <ul className={ADMIN_LIST}>
                {person.requests.map((request) => (
                  <li key={request.id}>
                    <Link href={`/admin/requests/${request.id}`} className={cn(ADMIN_ROW, "flex items-center justify-between gap-3 px-4 py-3")}>
                      <span className="grid min-w-0">
                        <span className="truncate text-sm font-medium">{serviceName(request.service_slug)}</span>
                        <span className="text-xs text-muted-foreground tabular-nums">{formatDate(request.created_at)}</span>
                      </span>
                      <ServiceStatusBadge status={request.status} side="team" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </AdminSection>
          <AdminSection title="Workspaces">
            {person.workspaces.length === 0 ? (
              <p className="text-sm text-muted-foreground">Not in any workspace.</p>
            ) : (
              <ul className={ADMIN_LIST}>
                {person.workspaces.map((workspace) => (
                  <li key={workspace.id}>
                    <Link href={`/admin/workspaces/${workspace.id}`} className={cn(ADMIN_ROW, "flex items-center justify-between gap-3 px-4 py-3 text-sm")}>
                      <span className="min-w-0 truncate font-medium">{workspace.name ?? "Unnamed workspace"}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {workspace.role === "owner" ? "Owner" : "Member"} · {workspace.member_count === 1 ? "1 person" : `${workspace.member_count} people`}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </AdminSection>
          <RecentChanges log={log} targetType="person" targetId={id} />
        </div>
        <div className="flex min-w-0 flex-col gap-8">
          <AdminSection title="Account">
            <div className={cn(ADMIN_CARD, "p-4")}>
              <AdminFacts
                className="sm:grid-cols-2"
                facts={[
                  { label: "Joined", value: formatDate(person.created_at) },
                  { label: "Last sign-in", value: formatDate(person.last_sign_in_at) },
                  { label: "Email confirmed", value: person.email_confirmed_at ? formatDate(person.email_confirmed_at) : "Not yet" },
                  { label: "Signs in with", value: person.sign_in_methods.length > 0 ? person.sign_in_methods.map(signInMethodLabel).join(", ") : "No sign-in method" },
                ]}
              />
            </div>
          </AdminSection>
          <PersonActions userId={id} displayName={person.display_name ?? ""} suspended={suspended} cantSuspend={cantSuspend} />
        </div>
      </div>
    </AdminPage>
  )
}
