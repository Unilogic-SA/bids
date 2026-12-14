"use client"

import Link from "next/link"
import { useState } from "react"

import { UserAvatar } from "@/components/account/user-avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Field, FieldContent, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { cancelInvitationAsAdmin, removeMemberAsAdmin, renameWorkspaceAsAdmin, resendInvitationAsAdmin, setWorkspaceQuotes } from "@/lib/admin/workspace-actions"
import { invitationState, sendStatusLabel, type AdminWorkspace } from "@/lib/admin/workspaces-rules"
import { cn } from "@/lib/utils"
import { Confirm } from "./confirm"
import { ADMIN_CARD, ADMIN_LIST, AdminSection } from "./parts"
import { useAdminAction } from "./use-admin-action"

const STATE_LABELS = { accepted: "Accepted", cancelled: "Cancelled", expired: "Expired", pending: "Pending" } as const
const dateFormat = new Intl.DateTimeFormat("en-ZA", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Johannesburg" })

export function WorkspaceDetails({ workspace }: { workspace: AdminWorkspace }) {
  const companyId = workspace.id
  const [name, setName] = useState(workspace.name ?? "")
  const { pending, run } = useAdminAction()
  return (
    <AdminSection title="Manage">
      <div className={cn(ADMIN_CARD, "flex flex-col gap-5 p-4")}>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            run(() => renameWorkspaceAsAdmin({ companyId, name }))
          }}
        >
          <Field>
            <FieldLabel htmlFor="workspace-name">Workspace name</FieldLabel>
            <div className="flex gap-2">
              <Input id="workspace-name" value={name} maxLength={100} required autoComplete="off" onChange={(event) => setName(event.target.value)} className="min-w-0 flex-1" />
              <Button type="submit" variant="outline" disabled={pending || name.trim() === "" || name.trim() === (workspace.name ?? "")}>
                Save
              </Button>
            </div>
          </Field>
        </form>
        <Field orientation="horizontal">
          <FieldContent>
            <FieldLabel htmlFor="workspace-quotes">Quotes</FieldLabel>
            <FieldDescription>{workspace.quotes_enabled ? "They can build and send quotes." : "Hidden for this workspace."}</FieldDescription>
          </FieldContent>
          <Switch id="workspace-quotes" checked={workspace.quotes_enabled} disabled={pending} onCheckedChange={(enabled) => run(() => setWorkspaceQuotes({ companyId, enabled }))} />
        </Field>
      </div>
    </AdminSection>
  )
}

export function WorkspacePeople({ workspace }: { workspace: AdminWorkspace }) {
  const { pending, run } = useAdminAction()
  return (
    <AdminSection title="People">
      <ul className={ADMIN_LIST}>
        {workspace.members.map((member) => {
          const name = member.display_name ?? member.email ?? "No email"
          return (
            <li key={member.user_id} className="flex items-center gap-3 px-4 py-3 text-sm">
              <UserAvatar name={name} className="size-9" fallbackClassName="text-xs" />
              <Link href={`/admin/people/${member.user_id}`} className="grid min-w-0 flex-1 underline-offset-4 hover:underline">
                <span className="truncate font-medium">{name}</span>
                {member.display_name ? <span className="truncate text-xs text-muted-foreground">{member.email}</span> : null}
              </Link>
              {member.role === "owner" ? (
                <Badge variant="secondary">Owner</Badge>
              ) : (
                <Confirm
                  title={`Remove ${name}?`}
                  description="They lose access to this workspace. Their to-dos here stay, with no one assigned. Their other workspaces are unchanged."
                  confirm="Remove"
                  cancel="Keep them"
                  onConfirm={() => run(() => removeMemberAsAdmin({ companyId: workspace.id, userId: member.user_id }))}
                >
                  <Button type="button" variant="outline" size="sm" disabled={pending}>
                    Remove
                  </Button>
                </Confirm>
              )}
            </li>
          )
        })}
      </ul>
    </AdminSection>
  )
}

export function WorkspaceInvitations({ workspace }: { workspace: AdminWorkspace }) {
  const { pending, run } = useAdminAction()
  const companyId = workspace.id
  return (
    <AdminSection title="Invitations">
      {workspace.invitations.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nobody has been invited.</p>
      ) : (
        <ul className={ADMIN_LIST}>
          {workspace.invitations.map((invitation) => {
            const state = invitationState(invitation)
            const open = state === "pending" || state === "expired"
            const failed = invitation.send_status === "failed" && open
            return (
              <li key={invitation.id} className="flex flex-col gap-3 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
                    <span className="wrap-anywhere">{invitation.email}</span>
                    <Badge variant={failed ? "destructive" : "secondary"}>{STATE_LABELS[state]}</Badge>
                  </p>
                  <p className={cn("text-xs", failed ? "text-destructive" : "text-muted-foreground")}>
                    {dateFormat.format(new Date(invitation.last_send_attempt_at))} · {sendStatusLabel(invitation)}
                  </p>
                </div>
                {open ? (
                  <div className="flex shrink-0 gap-2">
                    <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => run(() => resendInvitationAsAdmin({ companyId, invitationId: invitation.id }))}>
                      Send again
                    </Button>
                    {state === "pending" ? (
                      <Confirm
                        title="Cancel this invitation?"
                        description="The link in their email stops working. The owner can invite them again later."
                        confirm="Cancel invitation"
                        cancel="Keep it"
                        onConfirm={() => run(() => cancelInvitationAsAdmin({ companyId, invitationId: invitation.id }))}
                      >
                        <Button type="button" variant="ghost" size="sm" disabled={pending}>
                          Cancel
                        </Button>
                      </Confirm>
                    ) : null}
                  </div>
                ) : null}
              </li>
            )
          })}
        </ul>
      )}
    </AdminSection>
  )
}
