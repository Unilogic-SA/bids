import type { Metadata } from "next"
import Link from "next/link"
import { IconAlertTriangle, IconArrowRight, IconCircleCheck, IconMessages } from "@tabler/icons-react"

import { KeepRequestsCurrent } from "@/components/admin/keep-current"
import { ADMIN_CARD, ADMIN_LIST, AdminEmpty, AdminFacts, AdminPage, AdminProblem, AdminSection } from "@/components/admin/parts"
import { RequestList } from "@/components/admin/request-list"
import { Button } from "@/components/ui/button"
import { requireAdminSession } from "@/lib/admin/auth"
import { createAdminDashboard } from "@/lib/admin/dashboard"
import { getAdminMonitoringSnapshot } from "@/lib/admin/monitoring"
import { needsYouRows, weekFacts } from "@/lib/admin/needs-you"
import { loadAdminOverview } from "@/lib/admin/overview"
import { syncProblem } from "@/lib/admin/tenders-rules"
import { loadInbox } from "@/lib/services/admin"
import { inboxHref } from "@/lib/services/admin-inbox"
import { createServiceRoleClient } from "@/lib/supabase/server"
import { cn } from "@/lib/utils"

import { NOINDEX } from "./content/guides/shared"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Admin", robots: NOINDEX }

const SHOWN = 6

export default async function AdminHomePage() {
  await requireAdminSession("/admin")

  const checkedAt = new Date()
  const service = createServiceRoleClient()
  const [snapshot, overview, inbox] = await Promise.all([
    getAdminMonitoringSnapshot(checkedAt, { catalogueCounts: false }),
    loadAdminOverview(service, checkedAt),
    loadInbox(service, { view: "reply", query: "", page: 1 }),
  ])
  const dashboard = createAdminDashboard(snapshot)
  const feedNeedsLook = dashboard.health.tone === "attention" || dashboard.health.tone === "offline"
  const latestFailure = snapshot.latestRun?.status === "failed" && snapshot.latestRun.message ? ` ${syncProblem(snapshot.latestRun.message)}` : ""
  const rows = needsYouRows({
    ...overview.facts,
    feed: { needsLook: feedNeedsLook, title: dashboard.health.title, detail: `${dashboard.health.description}${latestFailure}` },
  })
  const waiting = inbox?.counts.reply ?? 0

  return (
    <AdminPage title="Home" description={!inbox ? undefined : waiting === 0 ? "Everyone has a reply." : waiting === 1 ? "1 person is waiting for a reply." : `${waiting} people are waiting for a reply.`}>
      {inbox ? <KeepRequestsCurrent waiting={waiting} /> : null}
      <div className="grid items-start gap-x-6 gap-y-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-8">
          <AdminSection
            title="Waiting for your reply"
            action={
              <Button asChild variant="ghost" size="sm" className="-mr-2 text-muted-foreground">
                <Link href={waiting > SHOWN ? inboxHref({ view: "reply" }) : "/admin/requests"}>
                  {waiting > SHOWN ? `See all ${waiting}` : "All requests"}
                  <IconArrowRight data-icon="inline-end" />
                </Link>
              </Button>
            }
          >
            {!inbox ? (
              <AdminProblem>Requests couldn&apos;t be loaded. Refresh the page.</AdminProblem>
            ) : inbox.items.length ? (
              <RequestList items={inbox.items.slice(0, SHOWN)} now={checkedAt.getTime()} />
            ) : (
              <AdminEmpty icon={IconMessages} title="Nobody is waiting">
                {inbox.counts.open === 0 ? "New service requests show up here." : `${inbox.counts.open === 1 ? "1 open request is" : `${inbox.counts.open} open requests are`} with the customer.`}
              </AdminEmpty>
            )}
          </AdminSection>

          <AdminSection title="Needs a look">
            {rows.length === 0 ? (
              <p className={cn(ADMIN_CARD, "flex items-center gap-2.5 px-4 py-3.5 text-sm text-muted-foreground")}>
                <IconCircleCheck aria-hidden="true" className="size-5 shrink-0 text-success" stroke={1.5} />
                Tenders, invitations and publishing are all fine.
              </p>
            ) : (
              <ul className={cn(ADMIN_LIST, "@container")}>
                {rows.map((row) => (
                  <li key={row.id} className="flex flex-col gap-3 px-4 py-3.5 @xl:flex-row @xl:items-center @xl:justify-between @xl:gap-6">
                    <div className="flex min-w-0 gap-3">
                      <IconAlertTriangle aria-hidden="true" className="size-5 shrink-0 text-warning" stroke={1.5} />
                      <div className="min-w-0 text-sm">
                        <p className="font-medium">{row.title}</p>
                        <p className="text-muted-foreground wrap-break-word">{row.detail}</p>
                      </div>
                    </div>
                    <Button asChild variant="outline" className="shrink-0 self-start @xl:self-auto">
                      <Link href={row.action.href}>{row.action.label}</Link>
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </AdminSection>
        </div>

        <div className="flex min-w-0 flex-col gap-8">
          {inbox ? (
            <AdminSection title="Requests">
              <ul className={ADMIN_LIST}>
                {(
                  [
                    { view: "reply", label: "Needs reply" },
                    { view: "waiting", label: "With customer" },
                    { view: "done", label: "Finished" },
                  ] as const
                ).map((item) => (
                  <li key={item.view}>
                    <Link href={inboxHref({ view: item.view })} className="flex min-h-11 items-center justify-between gap-3 px-4 text-sm outline-none transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset">
                      {item.label}
                      <span className="font-semibold tabular-nums">{inbox.counts[item.view]}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </AdminSection>
          ) : null}
          <AdminSection title="Last 7 days">
            <div className={cn(ADMIN_CARD, "p-4")}>
              {overview.week ? (
                <AdminFacts facts={weekFacts(overview.week)} className="sm:grid-cols-3 lg:grid-cols-2 [&_dd]:text-lg [&_dd]:font-semibold" />
              ) : (
                <p className="text-sm text-muted-foreground">This week&apos;s numbers couldn&apos;t be loaded.</p>
              )}
            </div>
          </AdminSection>
        </div>
      </div>
    </AdminPage>
  )
}
