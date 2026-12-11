"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { cancelInvitationAsAdmin, removeMemberAsAdmin, renameWorkspaceAsAdmin, resendInvitationAsAdmin, setWorkspaceQuotes } from "@/lib/admin/workspace-actions"
import { invitationState, sendStatusLabel, type AdminWorkspace } from "@/lib/admin/workspaces-rules"

const STATE_LABELS = { accepted: "Accepted", cancelled: "Cancelled", expired: "Expired", pending: "Pending" } as const
const dateFormat = new Intl.DateTimeFormat("en-ZA", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Johannesburg" })

export function WorkspaceAdminPanel({ workspace }: { workspace: AdminWorkspace }) {
  const router = useRouter()
  const [name, setName] = useState(workspace.name ?? "")
  const [message, setMessage] = useState<string | null>(null)
  const [removing, setRemoving] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const companyId = workspace.id

  const run = (work: () => Promise<{ ok: boolean; message: string }>) =>
    startTransition(async () => {
      const result = await work()
      setMessage(result.message)
      setRemoving(null)
      if (result.ok) router.refresh()
    })

  const removingMember = workspace.members.find((member) => member.user_id === removing)

  return (
    <>
      <section className="flex flex-col gap-4">
        <form
          className="flex max-w-xl flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            run(() => renameWorkspaceAsAdmin({ companyId, name }))
          }}
        >
          <Label htmlFor="workspace-name">Workspace name</Label>
          <div className="flex flex-wrap gap-2">
            <Input id="workspace-name" value={name} maxLength={100} required onChange={(event) => setName(event.target.value)} className="min-w-0 flex-1" />
            <Button type="submit" disabled={pending || name.trim() === "" || name.trim() === (workspace.name ?? "")}>
              Save name
            </Button>
          </div>
        </form>
        <div className="flex items-center gap-3">
          <Switch id="workspace-quotes" checked={workspace.quotes_enabled} disabled={pending} onCheckedChange={(enabled) => run(() => setWorkspaceQuotes({ companyId, enabled }))} />
          <Label htmlFor="workspace-quotes">Quotes {workspace.quotes_enabled ? "on" : "off"}</Label>
        </div>
        {message ? (
          <p role="status" className="text-sm text-muted-foreground">
            {message}
          </p>
        ) : null}
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-lg font-semibold">People</h3>
        <ul className="divide-y rounded-lg border text-sm">
          {workspace.members.map((member) => (
            <li key={member.user_id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <Link href={`/admin/people/${member.user_id}`} className="flex flex-col underline-offset-4 hover:underline">
                <span className="font-medium">{member.display_name ?? member.email ?? "No email"}</span>
                {member.display_name ? <span className="text-xs text-muted-foreground">{member.email}</span> : null}
              </Link>
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground">{member.role === "owner" ? "Owner" : "Member"}</span>
                {member.role === "member" ? (
                  <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => setRemoving(member.user_id)}>
                    Remove
                  </Button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <Dialog open={removing !== null} onOpenChange={(open) => (open ? null : setRemoving(null))}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove {removingMember?.display_name ?? removingMember?.email ?? "this member"}?</DialogTitle>
            <DialogDescription>They lose access to this workspace. Their to-dos here stay, with no one assigned. Their other workspaces are unchanged.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setRemoving(null)}>
              Keep them
            </Button>
            <Button type="button" variant="destructive" disabled={pending || !removing} onClick={() => removing && run(() => removeMemberAsAdmin({ companyId, userId: removing }))}>
              Remove
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <section className="flex flex-col gap-2">
        <h3 className="text-lg font-semibold">Invitations</h3>
        {workspace.invitations.length === 0 ? (
          <p className="text-sm text-muted-foreground">No invitations.</p>
        ) : (
          <ul className="divide-y rounded-lg border text-sm">
            {workspace.invitations.map((invitation) => {
              const state = invitationState(invitation)
              const open = state === "pending" || state === "expired"
              return (
                <li key={invitation.id} className="flex flex-col gap-2 px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-col gap-1">
                    <span className="font-medium break-all">{invitation.email}</span>
                    <span className="text-xs text-muted-foreground">
                      Sent {dateFormat.format(new Date(invitation.last_send_attempt_at))} · {sendStatusLabel(invitation)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={invitation.send_status === "failed" && open ? "destructive" : "secondary"}>{STATE_LABELS[state]}</Badge>
                    {open ? (
                      <Button type="button" size="sm" disabled={pending} onClick={() => run(() => resendInvitationAsAdmin({ companyId, invitationId: invitation.id }))}>
                        Resend
                      </Button>
                    ) : null}
                    {state === "pending" ? (
                      <ConfirmCancel disabled={pending} onConfirm={() => run(() => cancelInvitationAsAdmin({ companyId, invitationId: invitation.id }))} />
                    ) : null}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </>
  )
}

function ConfirmCancel({ disabled, onConfirm }: { disabled: boolean; onConfirm: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm" disabled={disabled}>
          Cancel invitation
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cancel this invitation?</DialogTitle>
          <DialogDescription>The link in their email stops working. The owner can invite them again later.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>
            Keep it
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={() => {
              setOpen(false)
              onConfirm()
            }}
          >
            Cancel invitation
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
