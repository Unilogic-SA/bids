import Link from "next/link"

import { Button } from "@/components/ui/button"
import type { AdminLogEvent } from "@/lib/admin/log"
import { adminActionLabel, adminLogHrefForTarget } from "@/lib/admin/log-links"
import { ADMIN_LIST, AdminSection } from "./parts"

const timeFormat = new Intl.DateTimeFormat("en-ZA", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Johannesburg" })
const SHOWN = 8

/** What admin did to one account or workspace, newest first. */
export function RecentChanges({ log, targetType, targetId }: { log: { events: AdminLogEvent[]; failed: boolean }; targetType: string; targetId: string }) {
  return (
    <AdminSection
      title="What admin did"
      action={
        <Button asChild variant="ghost" size="sm" className="-mr-2 text-muted-foreground">
          <Link href={adminLogHrefForTarget(targetType, targetId)}>Open in the log</Link>
        </Button>
      }
    >
      {log.failed ? (
        <p className="text-sm text-muted-foreground">The log couldn&apos;t be loaded.</p>
      ) : log.events.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing yet.</p>
      ) : (
        <ul className={ADMIN_LIST}>
          {log.events.slice(0, SHOWN).map((event) => (
            <li key={event.id} className="flex flex-wrap items-center justify-between gap-x-3 px-4 py-2.5 text-sm">
              <span>
                {adminActionLabel(event.action)}
                {event.outcome === "failed" ? <span className="text-destructive"> (failed)</span> : null}
              </span>
              <span className="text-xs text-muted-foreground tabular-nums">{timeFormat.format(new Date(event.createdAt))}</span>
            </li>
          ))}
        </ul>
      )}
    </AdminSection>
  )
}
