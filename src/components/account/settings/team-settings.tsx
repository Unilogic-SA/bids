"use client"

import { useEffect, useState, useTransition } from "react"
import { IconRefresh, IconSend } from "@tabler/icons-react"
import { posthog } from "@/lib/posthog"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import {
  cancelWorkspaceInvitation,
  inviteWorkspaceMember,
  loadWorkspaceMembers,
  removeWorkspaceMember,
  type InvitationActionResult,
} from "@/lib/workspace/invitation-actions"
import type { WorkspaceMembers as Members } from "@/lib/workspace/membership-service"
import { useWorkspace } from "@/components/workspace/workspace-provider"
import { useAccount } from "../account-provider"
import { ConfirmDialog } from "./confirm-dialog"
import { InlineStatus, SettingsPanel, SettingsSection, type SaveStatus } from "./settings-layout"

function initials(value: string) {
  const words = value.trim().split(/[\s._@-]+/).filter(Boolean)
  return ((words[0]?.[0] ?? "") + (words[1]?.[0] ?? "")).toUpperCase() || "?"
}

function inviteState(sendStatus: string, expired: boolean) {
  if (expired) return { label: "Expired", tone: "text-muted-foreground" }
  if (sendStatus === "sent") return { label: "Awaiting acceptance", tone: "text-muted-foreground" }
  if (sendStatus === "failed") return { label: "Email not sent. Resend after one minute.", tone: "text-destructive" }
  return { label: "Send not confirmed. Resend after one minute if needed.", tone: "text-warning" }
}

export function TeamSettings() {
  const { account } = useAccount()
  const workspace = useWorkspace()
  const [now, setNow] = useState(() => Date.now())
  const [members, setMembers] = useState<Members | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [offset, setOffset] = useState(0)
  const [revision, setRevision] = useState(0)
  const [email, setEmail] = useState("")
  const [inviteStatus, setInviteStatus] = useState<SaveStatus>(null)
  const [listStatus, setListStatus] = useState<SaveStatus>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<{ id: string; name: string } | null>(null)
  const [confirmError, setConfirmError] = useState("")
  const [pending, startTransition] = useTransition()
  const companyId = account.status === "signed-in" ? account.workspace.id : null

  useEffect(() => {
    let disposed = false
    if (companyId)
      void loadWorkspaceMembers(companyId, offset)
        .then((value) => {
          if (disposed) return
          setMembers((previous) =>
            value && offset > 0 && previous
              ? {
                  ...value,
                  invitations: Array.from(
                    new Map([...previous.invitations, ...value.invitations].map((invite) => [invite.id, invite])).values(),
                  ),
                }
              : value,
          )
          setNow(Date.now())
          setLoaded(true)
        })
        .catch(() => {
          if (!disposed) {
            setMembers(null)
            setLoaded(true)
          }
        })
    return () => {
      disposed = true
    }
  }, [companyId, revision, offset])

  if (account.status !== "signed-in" || !companyId) return null
  const owner = account.workspace.role === "owner"

  /** Runs one change, reports it beside the control that started it, then reloads the list. */
  function run(key: string, operation: () => Promise<InvitationActionResult>, report: (status: SaveStatus) => void, after?: () => void) {
    const current = workspace.accountGuard()
    setBusy(key)
    report(null)
    startTransition(async () => {
      try {
        const result = await operation()
        if (!current()) return
        report({ kind: result.ok ? "saved" : "error", message: result.message })
        if (result.ok) after?.()
        setOffset(0)
        setRevision((value) => value + 1)
      } catch {
        if (current()) report({ kind: "error", message: "This change could not be completed. Refresh and retry." })
      } finally {
        setBusy(null)
      }
    })
  }

  const seats = members ? `${members.members.length} of ${members.capacity} seats used` : null

  return (
    <SettingsPanel title="Team" description="Everyone in this workspace can see and edit all of its bids and quotes.">
      {owner ? (
        <SettingsSection
          title="Invite a teammate"
          description="They’ll get an email to join. Invitations expire after seven days and hold a seat until then."
          labelledBy="settings-team-invite"
        >
          <form
            className="grid max-w-lg gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              if (!email.trim() || pending) return
              run("invite", async () => {
                const result = await inviteWorkspaceMember(companyId, email)
                if (result.ok) posthog.capture("workspace_member_invited", { resend: false })
                return result
              }, setInviteStatus, () => setEmail(""))
            }}
          >
            <Label htmlFor="settings-invite-email" className="sr-only">
              Email address
            </Label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                id="settings-invite-email"
                type="email"
                autoComplete="off"
                maxLength={254}
                placeholder="colleague@company.co.za"
                disabled={pending || !account.invitationsEnabled}
                value={email}
                className="h-10 md:h-8"
                onChange={(event) => {
                  setEmail(event.target.value)
                  setInviteStatus(null)
                }}
              />
              <Button type="submit" className="h-10 shrink-0 md:h-8" disabled={pending || !account.invitationsEnabled || !email.trim()}>
                {busy === "invite" ? <Spinner /> : <IconSend />}
                {busy === "invite" ? "Sending…" : "Send invite"}
              </Button>
            </div>
            {!account.invitationsEnabled ? (
              <p className="text-xs text-muted-foreground">Invitations are temporarily unavailable. Existing access is unchanged.</p>
            ) : null}
            <InlineStatus status={inviteStatus} />
          </form>
        </SettingsSection>
      ) : null}

      <SettingsSection
        title="Members"
        description={owner ? seats : "Only the workspace owner can invite or remove members."}
        labelledBy="settings-team-members"
      >
        {!loaded ? (
          <div className="divide-y rounded-lg border" aria-busy="true">
            <span className="sr-only" role="status">
              Loading members…
            </span>
            {[1, 2].map((value) => (
              <div key={value} className="flex items-center gap-3 px-3 py-3" aria-hidden="true">
                <Skeleton className="size-8 rounded-full" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-3.5 w-40" />
                  <Skeleton className="h-3 w-56" />
                </div>
              </div>
            ))}
          </div>
        ) : !members ? (
          <Alert>
            <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
              <span>Members could not be loaded. Check your connection and retry.</span>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setLoaded(false)
                  setRevision((value) => value + 1)
                }}
              >
                <IconRefresh />
                Retry
              </Button>
            </AlertDescription>
          </Alert>
        ) : (
          <>
            <ul className="divide-y rounded-lg border">
              {members.members.map((member) => {
                const label = member.displayName || member.email || "Workspace member"
                const you = member.userId === account.user.id
                return (
                  <li key={member.userId} className="flex items-center gap-3 px-3 py-2.5">
                    <Avatar className="size-8 shrink-0">
                      <AvatarFallback className="bg-primary/10 text-[11px] font-medium text-primary">{initials(label)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {label}
                        {you ? <span className="font-normal text-muted-foreground"> (you)</span> : null}
                      </p>
                      {member.email && member.displayName ? <p className="truncate text-xs text-muted-foreground">{member.email}</p> : null}
                    </div>
                    {member.role === "owner" ? (
                      <Badge variant="secondary">Owner</Badge>
                    ) : owner ? (
                      <Button
                        type="button"
                        variant="ghost"
                        className="h-10 text-muted-foreground hover:bg-destructive/10 hover:text-destructive md:h-7"
                        disabled={pending}
                        aria-label={`Remove ${label}`}
                        onClick={() => {
                          setConfirmError("")
                          setConfirm({ id: member.userId, name: label })
                        }}
                      >
                        Remove
                      </Button>
                    ) : (
                      <span className="text-xs text-muted-foreground">Member</span>
                    )}
                  </li>
                )
              })}
            </ul>
            {owner && members.members.length === 1 && !members.invitations.length ? (
              <p className="text-xs text-muted-foreground">It’s just you for now. Invite a teammate above to prepare bids together.</p>
            ) : null}
            <InlineStatus status={listStatus} />
          </>
        )}
      </SettingsSection>

      {owner && members?.invitations.length ? (
        <SettingsSection title="Pending invitations" labelledBy="settings-team-pending">
          <ul className="divide-y rounded-lg border">
            {members.invitations.map((invite) => {
              const state = inviteState(invite.sendStatus, Date.parse(invite.expiresAt) < now)
              return (
                <li key={invite.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5">
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="truncate text-sm">{invite.email}</p>
                    <p className={`text-xs ${state.tone}`}>{state.label}</p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      className="h-10 md:h-7"
                      disabled={pending || !account.invitationsEnabled}
                      aria-label={`Resend invitation to ${invite.email}`}
                      onClick={() => run(`resend:${invite.id}`, async () => {
                        const result = await inviteWorkspaceMember(companyId, invite.email, invite.id)
                        if (result.ok) posthog.capture("workspace_member_invited", { resend: true })
                        return result
                      }, setListStatus)}
                    >
                      {busy === `resend:${invite.id}` ? <Spinner /> : null}
                      Resend
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-10 text-muted-foreground hover:bg-destructive/10 hover:text-destructive md:h-7"
                      disabled={pending}
                      aria-label={`Revoke invitation to ${invite.email}`}
                      onClick={() => run(`revoke:${invite.id}`, () => cancelWorkspaceInvitation(companyId, invite.id), setListStatus)}
                    >
                      {busy === `revoke:${invite.id}` ? <Spinner /> : null}
                      Revoke
                    </Button>
                  </div>
                </li>
              )
            })}
          </ul>
          {members.nextOffset !== null ? (
            <Button type="button" size="sm" variant="ghost" className="h-10 md:h-7" disabled={pending} onClick={() => setOffset(members.nextOffset!)}>
              Show more invitations
            </Button>
          ) : null}
        </SettingsSection>
      ) : null}

      <ConfirmDialog
        open={confirm !== null}
        title={`Remove ${confirm?.name ?? "this member"}?`}
        description="They’ll lose access to this workspace’s bids and quotes straight away. You can invite them again later."
        confirm="Remove member"
        pending={busy === "remove"}
        error={confirmError}
        onConfirm={() => {
          if (!confirm) return
          run(
            "remove",
            () => removeWorkspaceMember(companyId, confirm.id),
            (status) => {
              if (status?.kind === "error") setConfirmError(status.message)
              else if (status) setListStatus(status)
            },
            () => setConfirm(null),
          )
        }}
        onCancel={() => setConfirm(null)}
      />
    </SettingsPanel>
  )
}
