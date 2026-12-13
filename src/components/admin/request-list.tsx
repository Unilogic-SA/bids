import Link from "next/link"

import { UserAvatar } from "@/components/account/user-avatar"
import { whenOf } from "@/components/service-space/format"
import { lastLine } from "@/components/service-space/request-words"
import { ServiceStatusBadge } from "@/components/service-space/status-badge"
import { isLate, waited } from "@/lib/services/admin-inbox"
import type { InboxItem } from "@/lib/services/admin"
import { cn } from "@/lib/utils"
import { ADMIN_LIST, ADMIN_ROW } from "./parts"

/** Requests as rows: who, what they asked for, the latest message, and how long they have waited. Follows its own width, as Home shows it in a column. */
export function RequestList({ items, now }: { items: InboxItem[]; now: number }) {
  return (
    <ul className={cn(ADMIN_LIST, "@container")}>
      {items.map((item) => {
        const late = item.needsReply && isLate(item.customerAt, now)
        const wait = waited(item.customerAt, now)
        const name = item.contactName || item.email || "Customer"
        return (
          <li key={item.id}>
            <Link href={`/admin/requests/${item.id}`} className={cn(ADMIN_ROW, "flex gap-3 px-4 py-3.5 @3xl:items-center @3xl:gap-4")}>
              <UserAvatar name={name} src={item.avatarUrl} className="size-9" fallbackClassName="text-xs" />
              <span className="grid min-w-0 flex-1 gap-0.5 @3xl:grid-cols-[minmax(0,13rem)_minmax(0,1fr)_8.5rem_7rem] @3xl:items-center @3xl:gap-4">
                <span className="flex min-w-0 items-baseline justify-between gap-2 @3xl:grid @3xl:justify-normal @3xl:gap-0">
                  <span className="truncate text-sm font-semibold">{name}</span>
                  <span className="hidden truncate text-xs text-muted-foreground @3xl:block">{item.companyName || item.email}</span>
                  <Waiting className="@3xl:hidden" late={late} text={item.needsReply ? (wait === "just now" ? "Just now" : `Waiting ${wait}`) : whenOf(item.activeAt, now)} strong={item.needsReply} />
                </span>
                <span className="grid min-w-0">
                  <span className="truncate text-sm">{item.service}</span>
                  <span className={cn("truncate text-xs", item.unread ? "font-semibold text-foreground" : "text-muted-foreground")}>{item.last ? lastLine(item.last, item.status, "team") : "New request"}</span>
                </span>
                <span className="mt-1.5 flex @3xl:mt-0">
                  <ServiceStatusBadge status={item.status} side="team" />
                </span>
                <Waiting className="hidden text-right @3xl:block" late={late} text={item.needsReply ? (wait === "just now" ? "Just now" : `Waiting ${wait}`) : whenOf(item.activeAt, now)} strong={item.needsReply} />
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

function Waiting({ late, strong, text, className }: { late: boolean; strong: boolean; text: string; className?: string }) {
  return <span className={cn("shrink-0 text-xs tabular-nums", late ? "font-semibold text-destructive" : strong ? "font-medium text-foreground" : "text-muted-foreground", className)}>{text}</span>
}
