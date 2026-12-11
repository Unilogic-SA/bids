import type { Metadata } from "next"
import { IconAlertTriangle } from "@tabler/icons-react"

import { ServiceRequestsTable } from "@/components/admin/service-requests-table"
import { SiteHeader } from "@/components/site-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { requireAdminSession } from "@/lib/admin/auth"
import { logAdminView } from "@/lib/admin/guard"
import { listServiceRequests } from "@/lib/services/admin"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Requests",
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
}

export default async function AdminRequestsPage({ searchParams }: { searchParams: Promise<{ request?: string }> }) {
  await requireAdminSession("/admin/requests")
  const [{ requests, counts, failed }, params] = await Promise.all([listServiceRequests(), searchParams])
  // Customers' requests are their content: record each time admin opens them.
  const opened = params.request && requests.some((request) => request.id === params.request) ? params.request : null
  await logAdminView(opened ? "service_request" : "service_request_list", opened ?? "all", { count: requests.length })
  const open = requests.filter((request) => request.status !== "done" && request.status !== "closed").length

  return (
    <>
      <SiteHeader title="Requests" />
      <div className="flex flex-1 flex-col gap-4 px-4 py-4 lg:px-6">
        <div>
          <h2 className="text-lg font-semibold">Service requests</h2>
          <p className="text-sm text-muted-foreground">
            {requests.length} {requests.length === 1 ? "request" : "requests"}, {open} still open. We promise customers a reply within one
            working day.
          </p>
        </div>
        {failed ? (
          <Alert variant="destructive">
            <IconAlertTriangle />
            <AlertTitle>Requests could not be loaded</AlertTitle>
            <AlertDescription>Refresh the page. If it keeps failing, check the Supabase connection.</AlertDescription>
          </Alert>
        ) : null}
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
          {counts.map((service) => (
            <div key={service.slug} className="rounded-lg border bg-card px-3 py-2">
              <dt className="truncate text-xs text-muted-foreground">{service.name}</dt>
              <dd className="text-lg font-semibold tabular-nums">{service.count}</dd>
            </div>
          ))}
        </dl>
        <ServiceRequestsTable requests={requests} highlight={params.request ?? null} />
      </div>
    </>
  )
}
