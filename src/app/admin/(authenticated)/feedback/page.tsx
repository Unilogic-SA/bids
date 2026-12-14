import type { Metadata } from "next"
import { IconMessageHeart } from "@tabler/icons-react"

import { FeedbackList } from "@/components/admin/feedback-list"
import { AdminEmpty, AdminPage, AdminPager, AdminProblem, LinkTabs, withParams } from "@/components/admin/parts"
import { requireAdminSession } from "@/lib/admin/auth"
import { logAdminView } from "@/lib/admin/guard"
import { countNewFeedback, FEEDBACK_PAGE_SIZE, loadFeedback } from "@/lib/feedback/admin"
import { parseFeedbackView } from "@/lib/feedback/feedback"
import { createServiceRoleClient } from "@/lib/supabase/server"

import { NOINDEX } from "../content/guides/shared"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Feedback", robots: NOINDEX }

const href = (view: "new" | "done", page = 1) => withParams("/admin/feedback", { view: view === "done" ? "done" : null, page: page > 1 ? page : null })

export default async function AdminFeedbackPage({ searchParams }: { searchParams: Promise<{ view?: string | string[]; page?: string | string[] }> }) {
  await requireAdminSession("/admin/feedback")
  const params = await searchParams
  const view = parseFeedbackView(params.view)
  const page = Math.min(1000, Math.max(1, Math.trunc(Number(params.page)) || 1))
  const service = createServiceRoleClient()
  const [list, waiting] = await Promise.all([loadFeedback(service, view, page), countNewFeedback(service)])
  // What customers wrote is their content: record each time admin opens it.
  if (list?.items.length) await logAdminView("feedback", "all", { count: list.items.length })

  return (
    <AdminPage title="Feedback" description="What people sent through “Give us feedback”, newest first. They aren't expecting a reply.">
      <LinkTabs
        label="Feedback to show"
        tabs={[
          { href: href("new"), label: "New", count: waiting ?? undefined, current: view === "new" },
          { href: href("done"), label: "Done", current: view === "done" },
        ]}
      />
      {!list ? (
        <AdminProblem>Feedback couldn&apos;t be loaded. Refresh the page.</AdminProblem>
      ) : list.items.length ? (
        <>
          <FeedbackList items={list.items} now={new Date().getTime()} />
          <AdminPager page={page} pages={Math.ceil(list.total / FEEDBACK_PAGE_SIZE)} href={(next) => href(view, next)} />
        </>
      ) : (
        <AdminEmpty icon={IconMessageHeart} title={view === "new" ? "Nothing new" : "Nothing done yet"}>
          {view === "new" ? "When someone gives feedback, it shows up here." : "Feedback you mark as done is kept here."}
        </AdminEmpty>
      )}
    </AdminPage>
  )
}
