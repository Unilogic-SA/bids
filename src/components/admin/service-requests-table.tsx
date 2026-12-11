"use client"

import Link from "next/link"
import { useEffect, useState, useTransition } from "react"
import { IconBrandWhatsapp, IconPhone } from "@tabler/icons-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import type { AdminServiceRequest } from "@/lib/services/admin"
import { updateServiceRequest } from "@/lib/services/admin-actions"
import { formatSaPhone, whatsappNumber } from "@/lib/services/request"

// Kept in step with SERVICE_REQUEST_STATUSES (server module).
const STATUSES = [
  ["new", "New"],
  ["contacted", "Contacted"],
  ["in_progress", "In progress"],
  ["waiting_on_customer", "Waiting on customer"],
  ["done", "Done"],
  ["closed", "Closed"],
] as const

const when = new Intl.DateTimeFormat("en-ZA", { timeZone: "Africa/Johannesburg", dateStyle: "medium", timeStyle: "short" })

export function ServiceRequestsTable({ requests, highlight }: { requests: AdminServiceRequest[]; highlight: string | null }) {
  useEffect(() => {
    if (highlight) document.getElementById(`request-${highlight}`)?.scrollIntoView({ block: "center" })
  }, [highlight])

  if (!requests.length)
    return <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">No request matches these filters.</p>

  return (
    <div className="overflow-x-auto rounded-lg border">
      <Table>
        <TableHeader className="bg-muted">
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>Service</TableHead>
            <TableHead>Name</TableHead>
            <TableHead>Phone</TableHead>
            <TableHead>Company</TableHead>
            <TableHead>Email</TableHead>
            <TableHead className="min-w-64">Status and team note</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {requests.map((request) => (
            <RequestRow key={request.id} request={request} highlighted={request.id === highlight} />
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function RequestRow({ request, highlighted }: { request: AdminServiceRequest; highlighted: boolean }) {
  const [status, setStatus] = useState<string>(request.status)
  const [note, setNote] = useState(request.adminNote)
  const [pending, startTransition] = useTransition()
  const dirty = status !== request.status || note !== request.adminNote
  const whatsapp = whatsappNumber(request.phone)

  function save() {
    startTransition(async () => {
      const result = await updateServiceRequest({ id: request.id, status, adminNote: note }).catch(() => ({
        ok: false as const,
        message: "The change could not be saved. Please try again.",
      }))
      if (!result.ok) return void toast.error(result.message)
      if (result.emailed) toast.success("Saved. We emailed the customer that it's complete.")
      else if (result.emailFailed) toast.warning("Saved, but the completion email could not be sent. Let the customer know yourself.")
      else toast.success("Saved")
    })
  }

  return (
    <TableRow id={`request-${request.id}`} data-state={highlighted ? "selected" : undefined} className="align-top">
      <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">{when.format(new Date(request.createdAt))}</TableCell>
      <TableCell>
        <div className="font-medium">{request.serviceName}</div>
        <div className="text-xs text-muted-foreground">{request.priceLabel}</div>
        {request.note ? <p className="mt-1 max-w-64 text-xs whitespace-pre-wrap text-muted-foreground">{request.note}</p> : null}
      </TableCell>
      <TableCell>
        <Link href={`/admin/people/${request.userId}`} className="whitespace-nowrap font-medium underline-offset-4 hover:underline">
          {request.contactName}
        </Link>
        {request.workspaceId ? (
          <Link href={`/admin/workspaces/${request.workspaceId}`} className="mt-1 block text-xs text-muted-foreground underline-offset-4 hover:underline">
            {request.workspaceName ?? "Workspace"}
          </Link>
        ) : null}
      </TableCell>
      <TableCell className="whitespace-nowrap">
        <a href={`tel:${request.phone}`} className="inline-flex items-center gap-1 underline-offset-4 hover:underline">
          <IconPhone aria-hidden="true" className="size-3.5" />
          {formatSaPhone(request.phone)}
        </a>
        {whatsapp ? (
          <a
            href={`https://wa.me/${whatsapp}`}
            target="_blank"
            rel="noreferrer"
            className="mt-1 flex items-center gap-1 text-xs text-muted-foreground underline-offset-4 hover:underline"
          >
            <IconBrandWhatsapp aria-hidden="true" className="size-3.5" />
            WhatsApp
          </a>
        ) : null}
      </TableCell>
      <TableCell>{request.companyName || <span className="text-muted-foreground">Not given</span>}</TableCell>
      <TableCell className="whitespace-nowrap">
        {request.email ? (
          <a href={`mailto:${request.email}`} className="underline-offset-4 hover:underline">
            {request.email}
          </a>
        ) : (
          <span className="text-muted-foreground">Unknown</span>
        )}
      </TableCell>
      <TableCell>
        <div className="flex flex-col gap-2">
          <NativeSelect
            aria-label={`Status of ${request.contactName}'s ${request.serviceName} request`}
            value={status}
            disabled={pending}
            onChange={(event) => setStatus(event.target.value)}
            className="w-full"
          >
            {STATUSES.map(([value, label]) => (
              <NativeSelectOption key={value} value={value}>
                {label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <Textarea
            aria-label="Team note"
            placeholder="Team note (customers never see this)"
            value={note}
            maxLength={4000}
            rows={2}
            disabled={pending}
            onChange={(event) => setNote(event.target.value)}
            className="min-h-16 text-sm"
          />
          {dirty ? (
            <Button type="button" size="sm" onClick={save} disabled={pending} className="self-start">
              {status === "done" && request.status !== "done" ? "Save and email customer" : "Save"}
            </Button>
          ) : null}
        </div>
      </TableCell>
    </TableRow>
  )
}
