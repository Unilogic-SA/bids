import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { z } from "zod"

import { AdminPage, AdminProblem } from "@/components/admin/parts"
import { RequestSpace } from "@/components/admin/request-space"
import { requireAdminSession } from "@/lib/admin/auth"
import { logAdminView } from "@/lib/admin/guard"
import { loadRequestContext } from "@/lib/services/admin"
import { readThread } from "@/lib/services/space"
import { createServiceRoleClient } from "@/lib/supabase/server"

import { NOINDEX } from "../../content/guides/shared"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Request", robots: NOINDEX }

export default async function AdminRequestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()
  await requireAdminSession(`/admin/requests/${id}`)
  const service = createServiceRoleClient()
  const found = await Promise.all([readThread(service, id, { after: null, before: null }), loadRequestContext(service, id)]).catch((error: unknown) => {
    console.error("admin_request_failed", { message: error instanceof Error ? error.message : "unknown" })
    return null
  })
  if (!found)
    return (
      <AdminPage title="Request" trail={[{ name: "Requests", path: "/admin/requests" }, { name: "Request", path: `/admin/requests/${id}` }]}>
        <AdminProblem>This request couldn&apos;t be loaded. Refresh the page.</AdminProblem>
      </AdminPage>
    )
  const [thread, context] = found
  if (!thread || !context) notFound()
  // Customers' requests are their content: record each time admin opens one.
  await logAdminView("service_request", id)
  return <RequestSpace key={id} requestId={id} initial={thread} context={context} />
}
