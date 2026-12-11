import type { Metadata } from "next"
import Link from "next/link"

import { SiteHeader } from "@/components/site-header"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { requireAdminSession } from "@/lib/admin/auth"
import { listAdminEvents } from "@/lib/admin/log"
import { adminActionLabel, adminTargetHref, parseActionFilter, parseTargetFilter } from "@/lib/admin/log-links"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Log",
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
}

const timeFormat = new Intl.DateTimeFormat("en-ZA", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Africa/Johannesburg",
})

export default async function AdminLogPage({
  searchParams,
}: {
  searchParams: Promise<{ action?: string | string[]; target?: string | string[] }>
}) {
  await requireAdminSession("/admin/log")
  const params = await searchParams
  const action = parseActionFilter(params.action)
  const target = parseTargetFilter(params.target)
  const { events, actions, failed } = await listAdminEvents({
    action,
    targetType: target?.targetType,
    targetId: target?.targetId,
  })
  const targetLabel = target ? `${target.targetType.replaceAll("_", " ")} ${target.targetId.slice(0, 8)}` : null

  return (
    <>
      <SiteHeader title="Log" />
      <div className="flex flex-1 flex-col gap-4 px-4 py-6 lg:px-6">
        <div className="flex flex-col gap-1">
          <h2 className="text-2xl font-semibold tracking-tight">Change log</h2>
          <p className="text-sm text-muted-foreground">
            {targetLabel ? `Changes to ${targetLabel}, newest first.` : "Every change made in admin, newest first."} Shows the last 200.
          </p>
        </div>
        <form method="get" className="flex flex-wrap items-end gap-2">
          {target ? <input type="hidden" name="target" value={`${target.targetType}:${target.targetId}`} /> : null}
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Action</span>
            <NativeSelect name="action" defaultValue={action ?? ""} className="min-w-56">
              <NativeSelectOption value="">All actions</NativeSelectOption>
              {actions.map((value) => (
                <NativeSelectOption key={value} value={value}>
                  {adminActionLabel(value)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </label>
          <Button type="submit">Filter</Button>
          {action || target ? (
            <Button asChild variant="ghost">
              <Link href="/admin/log">Clear</Link>
            </Button>
          ) : null}
        </form>
        {failed ? (
          <Alert variant="destructive">
            <AlertDescription>The log couldn&apos;t be loaded. Refresh the page.</AlertDescription>
          </Alert>
        ) : events.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing has been changed in admin yet.</p>
        ) : (
          <div className="overflow-hidden rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Time</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Target</TableHead>
                  <TableHead>Outcome</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {events.map((event) => {
                  const href = adminTargetHref(event.targetType, event.targetId)
                  const target = event.targetId ? `${event.targetType.replaceAll("_", " ")} ${event.targetId.slice(0, 8)}` : event.targetType.replaceAll("_", " ")
                  return (
                    <TableRow key={event.id}>
                      <TableCell className="whitespace-nowrap tabular-nums">{timeFormat.format(new Date(event.createdAt))}</TableCell>
                      <TableCell>{adminActionLabel(event.action)}</TableCell>
                      <TableCell>
                        {href ? (
                          <Link href={href} className="underline-offset-4 hover:underline">
                            {target}
                          </Link>
                        ) : (
                          target
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={event.outcome === "ok" ? "secondary" : "destructive"}>{event.outcome === "ok" ? "Done" : "Failed"}</Badge>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </>
  )
}
