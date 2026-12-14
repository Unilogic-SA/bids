"use client"

import Link from "next/link"
import { IconArrowBackUp, IconCheck } from "@tabler/icons-react"

import { UserAvatar } from "@/components/account/user-avatar"
import { whenOf } from "@/components/service-space/format"
import { Button } from "@/components/ui/button"
import type { FeedbackItem } from "@/lib/feedback/admin"
import { setFeedbackDone } from "@/lib/feedback/admin-actions"
import { ADMIN_LIST } from "./parts"
import { requestsChanged } from "./updates"
import { useAdminAction } from "./use-admin-action"

const LINK = "underline-offset-4 hover:text-foreground hover:underline"

export function FeedbackList({ items, now }: { items: FeedbackItem[]; now: number }) {
  return (
    <ul className={ADMIN_LIST}>
      {items.map((item) => (
        <FeedbackRow key={item.id} item={item} now={now} />
      ))}
    </ul>
  )
}

function FeedbackRow({ item, now }: { item: FeedbackItem; now: number }) {
  const { pending, run } = useAdminAction()
  const done = Boolean(item.doneAt)
  return (
    <li className="flex gap-3 px-4 py-3.5">
      <UserAvatar name={item.person?.name ?? "Former customer"} src={item.person?.avatarUrl ?? null} className="size-9" fallbackClassName="text-xs" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-baseline justify-between gap-3">
          <p className="min-w-0 truncate text-sm font-semibold">
            {item.person ? (
              <Link href={`/admin/people/${item.person.id}`} className={LINK}>
                {item.person.name}
              </Link>
            ) : (
              "Former customer"
            )}
          </p>
          <time dateTime={item.createdAt} className="shrink-0 text-xs text-muted-foreground tabular-nums">
            {whenOf(item.createdAt, now)}
          </time>
        </div>
        <p className="text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap">{item.message}</p>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="min-w-0 text-xs text-muted-foreground wrap-anywhere">
            {item.workspace ? (
              <Link href={`/admin/workspaces/${item.workspace.id}`} className={LINK}>
                {item.workspace.name}
              </Link>
            ) : null}
            {item.workspace && item.page ? " · " : null}
            {item.page ? <>Sent from {item.page}</> : null}
          </p>
          <Button
            variant="outline"
            size="sm"
            disabled={pending}
            className="pointer-coarse:h-9"
            onClick={() => run(() => setFeedbackDone({ id: item.id, done: !done }), { done: done ? "Moved back to New." : "Marked as done.", onDone: requestsChanged })}
          >
            {done ? <IconArrowBackUp data-icon="inline-start" /> : <IconCheck data-icon="inline-start" />}
            {done ? "Move to New" : "Done"}
          </Button>
        </div>
      </div>
    </li>
  )
}
