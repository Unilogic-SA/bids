import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { z } from "zod"

import { PersonActions } from "@/components/admin/person-actions"
import { SiteHeader } from "@/components/site-header"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { requireAdminSession } from "@/lib/admin/auth"
import { listAdminEvents } from "@/lib/admin/log"
import { logAdminView } from "@/lib/admin/guard"
import { adminActionLabel, adminLogHrefForTarget } from "@/lib/admin/log-links"
import { lastSuspendReason, loadPerson } from "@/lib/admin/people"
import { isSuspended, signInMethodLabel, suspendProblem } from "@/lib/admin/people-rules"
import { SERVICE_REQUEST_STATUSES } from "@/lib/services/admin"
import { findService } from "@/lib/services/catalogue"
import { createServiceRoleClient } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Person", robots: { index: false, follow: false, googleBot: { index: false, follow: false } } }

const dateFormat = new Intl.DateTimeFormat("en-ZA", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Johannesburg" })
const timeFormat = new Intl.DateTimeFormat("en-ZA", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Johannesburg" })
const formatDate = (value: string | null) => (value ? dateFormat.format(new Date(value)) : "Never")
const statusLabel = (value: string) => SERVICE_REQUEST_STATUSES.find((status) => status.value === value)?.label ?? value

export default async function AdminPersonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()
  const session = await requireAdminSession(`/admin/people/${id}`)
  const service = createServiceRoleClient()
  const [{ person, failed }, log] = await Promise.all([loadPerson(service, id), listAdminEvents({ targetType: "person", targetId: id })])
  if (!person && !failed) notFound()
  // Opening an account or workspace shows the customer's content: record it.
  if (person) await logAdminView("person", id)

  if (!person) {
    return (
      <>
        <SiteHeader title="Person" />
        <div className="px-4 py-6 lg:px-6">
          <Alert variant="destructive">
            <AlertDescription>This account couldn&apos;t be loaded. Refresh the page.</AlertDescription>
          </Alert>
        </div>
      </>
    )
  }

  const suspended = isSuspended(person.banned_until)
  const reason = suspended ? await lastSuspendReason(service, id) : null
  const cantSuspend = suspendProblem({ actorId: session.user.id, targetId: id, targetIsAdmin: person.is_admin })

  return (
    <>
      <SiteHeader title="Person" />
      <div className="flex w-full max-w-4xl flex-1 flex-col gap-8 px-4 py-6 lg:px-6">
        <div className="flex flex-col gap-1">
          <Link href="/admin/people" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
            People
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-2xl font-semibold tracking-tight">{person.display_name ?? person.email ?? "Account"}</h2>
            {suspended ? <Badge variant="destructive">Suspended</Badge> : null}
            {person.is_admin ? <Badge variant="secondary">Admin</Badge> : null}
          </div>
          {person.display_name ? <p className="text-sm text-muted-foreground">{person.email}</p> : null}
        </div>

        {suspended ? (
          <Alert>
            <AlertDescription>This account can&apos;t sign in.{reason ? ` Reason: ${reason}` : ""}</AlertDescription>
          </Alert>
        ) : null}

        <dl className="grid grid-cols-1 gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">Joined</dt>
            <dd>{formatDate(person.created_at)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Last sign-in</dt>
            <dd>{formatDate(person.last_sign_in_at)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Email confirmed</dt>
            <dd>{person.email_confirmed_at ? formatDate(person.email_confirmed_at) : "Not yet"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Signs in with</dt>
            <dd>{person.sign_in_methods.length > 0 ? person.sign_in_methods.map(signInMethodLabel).join(", ") : "No sign-in method"}</dd>
          </div>
        </dl>

        <PersonActions userId={id} displayName={person.display_name ?? ""} suspended={suspended} cantSuspend={cantSuspend} />

        <section className="flex flex-col gap-2">
          <h3 className="text-lg font-semibold">Workspaces</h3>
          {person.workspaces.length === 0 ? (
            <p className="text-sm text-muted-foreground">Not in any workspace.</p>
          ) : (
            <ul className="divide-y rounded-lg border text-sm">
              {person.workspaces.map((workspace) => (
                <li key={workspace.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <Link href={`/admin/workspaces/${workspace.id}`} className="font-medium underline-offset-4 hover:underline">
                    {workspace.name ?? "Unnamed workspace"}
                  </Link>
                  <span className="text-muted-foreground">
                    {workspace.role === "owner" ? "Owner" : "Member"} · {workspace.member_count === 1 ? "1 person" : `${workspace.member_count} people`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="flex flex-col gap-2">
          <h3 className="text-lg font-semibold">Service requests</h3>
          {person.requests.length === 0 ? (
            <p className="text-sm text-muted-foreground">No requests.</p>
          ) : (
            <ul className="divide-y rounded-lg border text-sm">
              {person.requests.map((request) => (
                <li key={request.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <Link href={`/admin/requests?request=${request.id}`} className="font-medium underline-offset-4 hover:underline">
                    {findService(request.service_slug)?.name ?? request.service_slug}
                  </Link>
                  <span className="text-muted-foreground">
                    {statusLabel(request.status)} · {formatDate(request.created_at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="flex flex-col gap-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-lg font-semibold">Admin changes</h3>
            <Link href={adminLogHrefForTarget("person", id)} className="text-sm underline-offset-4 hover:underline">
              Open in the log
            </Link>
          </div>
          {log.failed ? (
            <p className="text-sm text-muted-foreground">The log couldn&apos;t be loaded.</p>
          ) : log.events.length === 0 ? (
            <p className="text-sm text-muted-foreground">No admin changes to this account.</p>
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
