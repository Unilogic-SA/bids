import type { Metadata } from "next"
import { IconMessages } from "@tabler/icons-react"

import { KeepRequestsCurrent } from "@/components/admin/keep-current"
import { AdminEmpty, AdminPage, AdminPager, AdminProblem, AdminSearch, LinkTabs } from "@/components/admin/parts"
import { RequestList } from "@/components/admin/request-list"
import { requireAdminSession } from "@/lib/admin/auth"
import { logAdminView } from "@/lib/admin/guard"
import { INBOX_PAGE_SIZE, loadInbox } from "@/lib/services/admin"
import { inboxHref, INBOX_VIEWS, parseInboxFilter, type InboxView } from "@/lib/services/admin-inbox"
import { createServiceRoleClient } from "@/lib/supabase/server"

import { NOINDEX } from "../content/guides/shared"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Requests", robots: NOINDEX }

const EMPTY: Record<InboxView, { title: string; text: string }> = {
  open: { title: "No open requests", text: "When someone asks for a service, it shows up here." },
  reply: { title: "Everyone has a reply", text: "Nobody is waiting on you." },
  waiting: { title: "Nothing is with a customer", text: "Requests you've replied to wait here until they answer." },
  done: { title: "Nothing finished yet", text: "Requests marked done or closed are kept here." },
  all: { title: "No requests yet", text: "When someone asks for a service, it shows up here." },
}

export default async function AdminRequestsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdminSession("/admin/requests")
  const filter = parseInboxFilter(await searchParams)
  const inbox = await loadInbox(createServiceRoleClient(), filter)
  // Customers' requests are their content: record each time admin opens them.
  if (inbox?.items.length) await logAdminView("service_request_list", "all", { count: inbox.items.length })
  const now = new Date().getTime()

  return (
    <AdminPage title="Requests" description="People waiting for a reply come first, the longest wait on top. We promise an answer within one working day.">
      {inbox ? <KeepRequestsCurrent waiting={inbox.counts.reply} /> : null}
      <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <LinkTabs
          label="Requests to show"
          tabs={INBOX_VIEWS.map((view) => ({
            href: inboxHref({ view: view.value, query: filter.query }),
            label: view.label,
            count: inbox?.counts[view.value],
            current: view.value === filter.view,
          }))}
        />
        <AdminSearch action="/admin/requests" query={filter.query} label="Search by name, business or email" keep={{ view: filter.view === "open" ? undefined : filter.view }} />
      </div>
      {!inbox ? (
        <AdminProblem>Requests couldn&apos;t be loaded. Refresh the page.</AdminProblem>
      ) : inbox.items.length ? (
        <>
          <RequestList items={inbox.items} now={now} />
          <AdminPager page={filter.page} pages={Math.ceil(inbox.total / INBOX_PAGE_SIZE)} href={(page) => inboxHref({ ...filter, page })} />
        </>
      ) : filter.query ? (
        <AdminEmpty icon={IconMessages} title="No matches">
          Nothing here matches &ldquo;{filter.query}&rdquo;.
        </AdminEmpty>
      ) : (
        <AdminEmpty icon={IconMessages} title={EMPTY[filter.view].title}>
          {EMPTY[filter.view].text}
        </AdminEmpty>
      )}
    </AdminPage>
  )
}
