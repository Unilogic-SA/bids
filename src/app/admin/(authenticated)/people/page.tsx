import type { Metadata } from "next"
import Link from "next/link"
import { IconUsers } from "@tabler/icons-react"

import { UserAvatar } from "@/components/account/user-avatar"
import { ADMIN_LIST, ADMIN_ROW, AdminEmpty, AdminPage, AdminPager, AdminProblem, AdminSearch, withParams } from "@/components/admin/parts"
import { Badge } from "@/components/ui/badge"
import { requireAdminSession } from "@/lib/admin/auth"
import { listPeople } from "@/lib/admin/people"
import { isSuspended, parsePage, parsePeopleQuery, PEOPLE_PAGE_SIZE } from "@/lib/admin/people-rules"
import { createServiceRoleClient } from "@/lib/supabase/server"
import { cn } from "@/lib/utils"

import { NOINDEX } from "../content/guides/shared"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "People", robots: NOINDEX }

const dateFormat = new Intl.DateTimeFormat("en-ZA", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Johannesburg" })
const formatDate = (value: string | null) => (value ? dateFormat.format(new Date(value)) : "Never")

export default async function AdminPeoplePage({ searchParams }: { searchParams: Promise<{ q?: string | string[]; page?: string | string[] }> }) {
  await requireAdminSession("/admin/people")
  const params = await searchParams
  const query = parsePeopleQuery(params.q)
  const page = parsePage(params.page)
  const { people, total, failed } = await listPeople(createServiceRoleClient(), query, page)

  return (
    <AdminPage title="People" description="Every OpenBids account, newest first.">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <AdminSearch action="/admin/people" query={query} label="Search by name or email" />
        {!failed && people.length ? <p className="text-sm text-muted-foreground tabular-nums">{total === 1 ? "1 account" : `${total.toLocaleString("en-ZA")} accounts`}</p> : null}
      </div>
      {failed ? (
        <AdminProblem>Accounts couldn&apos;t be loaded. Refresh the page.</AdminProblem>
      ) : people.length === 0 ? (
        <AdminEmpty icon={IconUsers} title={query ? "No matches" : "No accounts yet"}>
          {query ? <>No account matches &ldquo;{query}&rdquo;.</> : null}
        </AdminEmpty>
      ) : (
        <>
          <ul className={ADMIN_LIST}>
            {people.map((person) => {
              const name = person.display_name ?? person.email ?? "No email"
              return (
                <li key={person.user_id}>
                  <Link href={`/admin/people/${person.user_id}`} className={cn(ADMIN_ROW, "flex items-center gap-3 px-4 py-3 md:gap-4")}>
                    <UserAvatar name={name} className="size-9" fallbackClassName="text-xs" />
                    <span className="grid min-w-0 flex-1 gap-0.5 md:grid-cols-[minmax(0,1fr)_9rem_9rem_7rem] md:items-center md:gap-4">
                      <span className="grid min-w-0">
                        <span className="flex min-w-0 items-center gap-2 text-sm font-semibold">
                          <span className="truncate">{name}</span>
                          {isSuspended(person.banned_until) ? <Badge variant="destructive">Suspended</Badge> : null}
                        </span>
                        {person.display_name ? <span className="truncate text-xs text-muted-foreground">{person.email}</span> : null}
                      </span>
                      <span className="text-xs text-muted-foreground tabular-nums">Joined {formatDate(person.created_at)}</span>
                      <span className="hidden text-xs text-muted-foreground tabular-nums md:block">{person.last_sign_in_at ? `Signed in ${formatDate(person.last_sign_in_at)}` : "Never signed in"}</span>
                      <span className="hidden text-xs text-muted-foreground tabular-nums md:block md:text-right">{person.workspace_count === 1 ? "1 workspace" : `${person.workspace_count} workspaces`}</span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
          <AdminPager page={page} pages={Math.ceil(total / PEOPLE_PAGE_SIZE)} href={(next) => withParams("/admin/people", { q: query, page: next > 1 ? next : null })} />
        </>
      )}
    </AdminPage>
  )
}
