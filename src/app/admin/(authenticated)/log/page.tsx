import type { Metadata } from "next"
import Link from "next/link"
import { IconHistory } from "@tabler/icons-react"

import { LogFilter } from "@/components/admin/log-filter"
import { ADMIN_LIST, AdminEmpty, AdminPage, AdminProblem, AdminSection } from "@/components/admin/parts"
import { dayOf, timeOf } from "@/components/service-space/format"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { requireAdminSession } from "@/lib/admin/auth"
import { listAdminEvents, type AdminLogEvent } from "@/lib/admin/log"
import { adminActionLabel, adminTargetHref, adminTargetLabel, parseActionFilter, parseTargetFilter } from "@/lib/admin/log-links"

import { NOINDEX } from "../content/guides/shared"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Log", robots: NOINDEX }

export default async function AdminLogPage({ searchParams }: { searchParams: Promise<{ action?: string | string[]; target?: string | string[] }> }) {
  await requireAdminSession("/admin/log")
  const params = await searchParams
  const views = params.action === "all"
  const action = views ? null : parseActionFilter(params.action)
  const target = parseTargetFilter(params.target)
  const { events, actions, failed } = await listAdminEvents({ action, views: views || Boolean(target), targetType: target?.targetType, targetId: target?.targetId })

  const days: { day: string; events: AdminLogEvent[] }[] = []
  for (const event of events) {
    const day = dayOf(event.createdAt)
    if (days.at(-1)?.day === day) days.at(-1)!.events.push(event)
    else days.push({ day, events: [event] })
  }

  return (
    <AdminPage title="Log" description={`${target ? `What happened to ${adminTargetLabel(target.targetType, target.targetId)}` : "What was changed in admin"}, newest first. Shows the last 200.`}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <LogFilter action={views ? "all" : action} actions={action && !actions.includes(action) ? [action, ...actions] : actions} target={target ? `${target.targetType}:${target.targetId}` : null} />
        {action || target ? (
          <Button asChild variant="ghost" className="max-sm:self-start">
            <Link href="/admin/log">Clear</Link>
          </Button>
        ) : null}
      </div>
      {failed ? (
        <AdminProblem>The log couldn&apos;t be loaded. Refresh the page.</AdminProblem>
      ) : events.length === 0 ? (
        <AdminEmpty icon={IconHistory} title={action || target ? "Nothing matches" : "Nothing yet"}>
          {action || target ? "Choose something else above." : "Changes you make in admin are listed here."}
        </AdminEmpty>
      ) : (
        <div className="flex flex-col gap-6">
          {days.map(({ day, events: entries }) => (
            <AdminSection key={entries[0].id} title={day}>
              <ul className={ADMIN_LIST}>
                {entries.map((event) => {
                  const href = adminTargetHref(event.targetType, event.targetId)
                  const label = adminTargetLabel(event.targetType, event.targetId)
                  return (
                    <li key={event.id} className="grid grid-cols-[3rem_minmax(0,1fr)] items-baseline gap-x-3 px-4 py-2.5 text-sm sm:grid-cols-[3rem_minmax(0,1fr)_minmax(0,16rem)]">
                      <time dateTime={event.createdAt} className="text-xs text-muted-foreground tabular-nums">
                        {timeOf(event.createdAt)}
                      </time>
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        {adminActionLabel(event.action)}
                        {event.outcome === "failed" ? <Badge variant="destructive">Failed</Badge> : null}
                      </span>
                      <span className="truncate text-xs text-muted-foreground max-sm:col-start-2 sm:text-right">
                        {href ? (
                          <Link href={href} className="underline-offset-4 hover:underline">
                            {label}
                          </Link>
                        ) : (
                          label
                        )}
                      </span>
                    </li>
                  )
                })}
              </ul>
            </AdminSection>
          ))}
        </div>
      )}
    </AdminPage>
  )
}
