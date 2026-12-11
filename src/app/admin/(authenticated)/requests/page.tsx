import type { Metadata } from "next"
import Link from "next/link"
import { IconAlertTriangle } from "@tabler/icons-react"

import { FailedInvitations } from "@/components/admin/failed-invitations"
import { ServiceRequestsTable } from "@/components/admin/service-requests-table"
import { SiteHeader } from "@/components/site-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { requireAdminSession } from "@/lib/admin/auth"
import { logAdminView } from "@/lib/admin/guard"
import { listFailedInvitations, listServiceRequests } from "@/lib/services/admin"
import { SERVICES } from "@/lib/services/catalogue"
import { parseRequestFilters, REQUEST_STATUS_FILTERS } from "@/lib/services/request-filters"
import { createServiceRoleClient } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Requests",
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
}

type Params = { request?: string; status?: string | string[]; service?: string | string[] }

export default async function AdminRequestsPage({ searchParams }: { searchParams: Promise<Params> }) {
  await requireAdminSession("/admin/requests")
  const params = await searchParams
  const filters = parseRequestFilters(params, SERVICES.map((service) => service.slug))
  const [{ requests, total, failed }, emails] = await Promise.all([listServiceRequests(filters), listFailedInvitations(createServiceRoleClient())])
  const statusLabel = REQUEST_STATUS_FILTERS.find((filter) => filter.value === filters.status)?.label ?? "Open"
  const serviceName = SERVICES.find((service) => service.slug === filters.service)?.name
  const filtered = filters.status !== "open" || filters.service !== null
  // Customers' requests are their content: record each time admin opens them.
  const opened = params.request && requests.some((request) => request.id === params.request) ? params.request : null
  await logAdminView(opened ? "service_request" : "service_request_list", opened ?? "all", { count: requests.length, status: filters.status })

  return (
    <>
      <SiteHeader title="Requests" />
      <div className="flex flex-1 flex-col gap-8 px-4 py-6 lg:px-6">
        <section className="flex flex-col gap-4" aria-labelledby="requests-heading">
          <div className="flex flex-col gap-1">
            <h2 id="requests-heading" className="text-2xl font-semibold tracking-tight">
              Service requests
            </h2>
            <p className="text-sm text-muted-foreground">We promise customers a reply within one working day. Moving a request to Done emails the customer once.</p>
          </div>

          <form method="get" className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="filter-status">Status</Label>
              <NativeSelect id="filter-status" name="status" defaultValue={filters.status}>
                {REQUEST_STATUS_FILTERS.map((filter) => (
                  <NativeSelectOption key={filter.value} value={filter.value}>
                    {filter.label}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="filter-service">Service</Label>
              <NativeSelect id="filter-service" name="service" defaultValue={filters.service ?? ""}>
                <NativeSelectOption value="">Every service</NativeSelectOption>
                {SERVICES.map((service) => (
                  <NativeSelectOption key={service.slug} value={service.slug}>
                    {service.name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
            <Button type="submit">Show</Button>
            {filtered ? (
              <Button asChild variant="ghost">
                <Link href="/admin/requests">Reset</Link>
              </Button>
            ) : null}
          </form>

          {failed ? (
            <Alert variant="destructive">
              <IconAlertTriangle />
              <AlertTitle>Requests could not be loaded</AlertTitle>
              <AlertDescription>Refresh the page. If it keeps failing, check the Supabase connection.</AlertDescription>
            </Alert>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                {total === 1 ? "1 request" : `${total.toLocaleString("en-ZA")} requests`}: {statusLabel.toLowerCase()}
                {serviceName ? `, ${serviceName}` : ", every service"}
                {total > requests.length ? `. Showing the newest ${requests.length}.` : "."}
              </p>
              <ServiceRequestsTable requests={requests} highlight={params.request ?? null} />
            </>
          )}
        </section>

        <section id="emails" className="flex scroll-mt-20 flex-col gap-3" aria-labelledby="emails-heading">
          <div className="flex flex-col gap-1">
            <h3 id="emails-heading" className="text-lg font-semibold">
              Emails that didn&apos;t send
            </h3>
            <p className="text-sm text-muted-foreground">Workspace invitations still waiting to be accepted whose email failed or was never confirmed.</p>
          </div>
          {emails.failed ? (
            <Alert variant="destructive">
              <AlertDescription>Invitations couldn&apos;t be loaded. Refresh the page.</AlertDescription>
            </Alert>
          ) : (
            <FailedInvitations invitations={emails.invitations} />
          )}
        </section>
      </div>
    </>
  )
}
