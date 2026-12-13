import type { Metadata } from "next"
import Link from "next/link"
import { IconSearch } from "@tabler/icons-react"

import { ADMIN_LIST, ADMIN_ROW, AdminEmpty, AdminPage, AdminProblem, AdminSection, withParams } from "@/components/admin/parts"
import { RequestList } from "@/components/admin/request-list"
import { TenderHits } from "@/components/admin/tender-hits"
import { UserAvatar } from "@/components/account/user-avatar"
import { Button } from "@/components/ui/button"
import { requireAdminSession } from "@/lib/admin/auth"
import { logAdminView } from "@/lib/admin/guard"
import { listPeople } from "@/lib/admin/people"
import { parsePeopleQuery } from "@/lib/admin/people-rules"
import { lookupTenders } from "@/lib/admin/tenders"
import { parseLookup } from "@/lib/admin/tenders-rules"
import { listWorkspaces } from "@/lib/admin/workspaces"
import { loadInbox } from "@/lib/services/admin"
import { inboxHref } from "@/lib/services/admin-inbox"
import { createServiceRoleClient } from "@/lib/supabase/server"
import { cn } from "@/lib/utils"

import { NOINDEX } from "../content/guides/shared"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Search", robots: NOINDEX }

const SHOWN = 5

/** One search over everything admin holds, a few of each with a way to the rest. */
export default async function AdminSearchPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  await requireAdminSession("/admin/search")
  const params = await searchParams
  const query = parsePeopleQuery(params.q)
  if (!query)
    return (
      <AdminPage title="Search">
        <AdminEmpty icon={IconSearch} title="What are you looking for?">
          Type a name, email, business or tender number at the top of the page.
        </AdminEmpty>
      </AdminPage>
    )

  const service = createServiceRoleClient()
  const lookup = parseLookup(params.q)
  const [inbox, people, workspaces, tenders] = await Promise.all([
    loadInbox(service, { view: "all", query, page: 1 }),
    listPeople(service, query, 1),
    listWorkspaces(service, query, 1),
    lookup ? lookupTenders(service, lookup) : Promise.resolve({ hits: [], failed: false }),
  ])
  if (inbox?.items.length) await logAdminView("service_request_list", "all", { count: Math.min(inbox.items.length, SHOWN) })
  const failed = !inbox || people.failed || workspaces.failed || tenders.failed
  const found = (inbox?.items.length ?? 0) + people.people.length + workspaces.workspaces.length + tenders.hits.length

  return (
    <AdminPage title={<span className="wrap-anywhere">Results for &ldquo;{query}&rdquo;</span>}>
      {failed ? <AdminProblem>Some results couldn&apos;t be loaded. Refresh the page.</AdminProblem> : null}
      {found === 0 && !failed ? (
        <AdminEmpty icon={IconSearch} title="No matches">
          Try part of a name, an email address or a tender number.
        </AdminEmpty>
      ) : (
        <div className="flex flex-col gap-8">
          {inbox?.items.length ? (
            <AdminSection title="Requests" action={<More show={inbox.total > SHOWN} href={inboxHref({ view: "all", query })} total={inbox.total} />}>
              <RequestList items={inbox.items.slice(0, SHOWN)} now={new Date().getTime()} />
            </AdminSection>
          ) : null}
          {people.people.length ? (
            <AdminSection title="People" action={<More show={people.total > SHOWN} href={withParams("/admin/people", { q: query })} total={people.total} />}>
              <ul className={ADMIN_LIST}>
                {people.people.slice(0, SHOWN).map((person) => {
                  const name = person.display_name ?? person.email ?? "No email"
                  return (
                    <li key={person.user_id}>
                      <Link href={`/admin/people/${person.user_id}`} className={cn(ADMIN_ROW, "flex items-center gap-3 px-4 py-3")}>
                        <UserAvatar name={name} className="size-9" fallbackClassName="text-xs" />
                        <span className="grid min-w-0">
                          <span className="truncate text-sm font-medium">{name}</span>
                          {person.display_name ? <span className="truncate text-xs text-muted-foreground">{person.email}</span> : null}
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </AdminSection>
          ) : null}
          {workspaces.workspaces.length ? (
            <AdminSection title="Workspaces" action={<More show={workspaces.total > SHOWN} href={withParams("/admin/workspaces", { q: query })} total={workspaces.total} />}>
              <ul className={ADMIN_LIST}>
                {workspaces.workspaces.slice(0, SHOWN).map((workspace) => (
                  <li key={workspace.id}>
                    <Link href={`/admin/workspaces/${workspace.id}`} className={cn(ADMIN_ROW, "grid px-4 py-3")}>
                      <span className="truncate text-sm font-medium">{workspace.name ?? "Unnamed workspace"}</span>
                      <span className="truncate text-xs text-muted-foreground">{workspace.owner_email ?? "Owner has no email"}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </AdminSection>
          ) : null}
          {tenders.hits.length ? (
            <AdminSection title="Tenders" action={<More show={tenders.hits.length > SHOWN} href={withParams("/admin/tenders", { q: query })} />}>
              <TenderHits hits={tenders.hits.slice(0, SHOWN)} />
            </AdminSection>
          ) : null}
        </div>
      )}
    </AdminPage>
  )
}

function More({ show, href, total }: { show: boolean; href: string; total?: number }) {
  return show ? (
    <Button asChild variant="ghost" size="sm" className="-mr-2 text-muted-foreground">
      <Link href={href}>{total ? `See all ${total}` : "See more"}</Link>
    </Button>
  ) : null
}
