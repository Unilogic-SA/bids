"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"

import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { resendInvitationAsAdmin } from "@/lib/admin/workspace-actions"
import { sendStatusLabel } from "@/lib/admin/workspaces-rules"
import type { FailedInvitation } from "@/lib/services/admin"

const when = new Intl.DateTimeFormat("en-ZA", { timeZone: "Africa/Johannesburg", dateStyle: "medium", timeStyle: "short" })

export function FailedInvitations({ invitations }: { invitations: FailedInvitation[] }) {
  if (!invitations.length) return <p className="text-sm text-muted-foreground">Every pending invitation email went out.</p>
  return (
    <div className="overflow-x-auto rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Workspace</TableHead>
            <TableHead>Invited</TableHead>
            <TableHead>What happened</TableHead>
            <TableHead>Last try</TableHead>
            <TableHead>
              <span className="sr-only">Resend</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {invitations.map((invitation) => (
            <FailedRow key={invitation.id} invitation={invitation} />
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function FailedRow({ invitation }: { invitation: FailedInvitation }) {
  const router = useRouter()
  const [message, setMessage] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  // A send still "sending" after a minute reads as not confirmed, as on the workspace page.
  const status = invitation.send_status === "sending" ? "unknown" : invitation.send_status

  return (
    <TableRow className="align-top">
      <TableCell>
        <Link href={`/admin/workspaces/${invitation.company_id}`} className="font-medium underline-offset-4 hover:underline">
          {invitation.companies?.name ?? "Workspace"}
        </Link>
      </TableCell>
      <TableCell className="whitespace-nowrap">{invitation.email_normalized}</TableCell>
      <TableCell>{sendStatusLabel({ send_status: status, send_error_code: invitation.send_error_code })}</TableCell>
      <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">{when.format(new Date(invitation.last_send_attempt_at))}</TableCell>
      <TableCell>
        <div className="flex flex-col items-start gap-1">
          <Button
            type="button"
            size="sm"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const result = await resendInvitationAsAdmin({ companyId: invitation.company_id, invitationId: invitation.id })
                setMessage(result.message ?? (result.ok ? "Sent again." : "It didn't send. Try again."))
                if (result.ok) router.refresh()
              })
            }
          >
            Resend
          </Button>
          {message ? (
            <span role="status" className="text-xs text-muted-foreground">
              {message}
            </span>
          ) : null}
        </div>
      </TableCell>
    </TableRow>
  )
}
