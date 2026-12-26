"use client"

import { useEffect, useState, useTransition } from "react"
import { IconSend } from "@tabler/icons-react"
import { toast } from "sonner"
import { posthog } from "@/lib/posthog"
import { UserAvatar } from "../user-avatar"
import { Badge } from "@/components/ui/badge"
import { LoadFailure } from "@/components/load-failure"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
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
import { EMAIL_RULE, useFieldErrors } from "@/hooks/use-field-errors"
import { readAgain } from "@/lib/read-again"
import { useWorkspace } from "@/components/workspace/workspace-provider"
import { useAccount } from "../account-provider"
import { ConfirmDialog } from "./confirm-dialog"
import { SettingsPanel, SettingsSection } from "./settings-layout"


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
  const [inviteError, setInviteError] = useState("")
  const invite = useFieldErrors({ "settings-invite-email": EMAIL_RULE })
  const [busy, setBusy] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<{ id: string; name: string } | null>(null)
  const [confirmError, setConfirmError] = useState("")
  const [pending, startTransition] = useTransition()
  const companyId = account.status === "signed-in" ? account.workspace.id : null

  useEffect(() => {
    let disposed = false
    if (companyId)
      void readAgain(() => loadWorkspaceMembers(companyId, offset))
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

  /** Runs one change, then reloads the list. A toast says it worked; `fail` says why it didn’t. */
  function run(key: string, operation: () => Promise<InvitationActionResult>, fail: (message: string) => void, after?: () => void) {
    const current = workspace.accountGuard()
    setBusy(key)
    startTransition(async () => {
      try {
        const result = await operation()
        if (!current()) return
        if (result.ok) {
          toast.success(result.message)
          after?.()
        } else fail(result.message)
        setOffset(0)
        setRevision((value) => value + 1)
      } catch {
        if (current()) fail("This change could not be completed. Refresh and try again.")
      } finally {
        setBusy(null)
      }
    })
  }

  const problem = invite.errors["settings-invite-email"] ?? inviteError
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
            className="max-w-lg"
            {...invite.form}
            onSubmit={(event) => {
              setInviteError("")
              if (!invite.check(event)) return
              event.preventDefault()
              if (pending) return
              run("invite", async () => {
                const result = await inviteWorkspaceMember(companyId, email)
                if (result.ok) posthog.capture("workspace_member_invited", { resend: false })
                return result
              }, setInviteError, () => setEmail(""))
            }}
          >
            <Field data-invalid={Boolean(problem) || undefined}>
              <FieldLabel htmlFor="settings-invite-email" className="sr-only">
                Email address
              </FieldLabel>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id="settings-invite-email"
                  type="email"
                  required
                  aria-invalid={Boolean(problem) || undefined}
                  aria-describedby={problem ? "settings-invite-error" : undefined}
                  autoComplete="off"
                  maxLength={254}
                  placeholder="colleague@company.co.za"
                  // Read-only, not disabled, while sending: the cursor stays for the next address.
                  readOnly={pending}
                  disabled={!account.invitationsEnabled}
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value)
                    setInviteError("")
                  }}
                />
                <Button type="submit" className="shrink-0" disabled={pending || !account.invitationsEnabled}>
                  {busy === "invite" ? <Spinner /> : <IconSend />}
                  {busy === "invite" ? "Sending…" : "Send invite"}
                </Button>
              </div>
              {!account.invitationsEnabled ? (
                <p className="text-xs text-muted-foreground">Invitations are temporarily unavailable. Existing access is unchanged.</p>
              ) : null}
              {problem ? <FieldError id="settings-invite-error">{problem}</FieldError> : null}
            </Field>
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
          <LoadFailure
            onRetry={() => {
              setLoaded(false)
              setRevision((value) => value + 1)
            }}
          >
            Members could not be loaded. Check your connection and try again.
          </LoadFailure>
        ) : (
          <>
            <ul className="divide-y rounded-lg border">
              {members.members.map((member) => {
                const label = member.displayName || member.email || "Workspace member"
                const you = member.userId === account.user.id
                return (
                  <li key={member.userId} className="flex items-center gap-3 px-3 py-2.5">
                    <UserAvatar name={label} src={member.avatarUrl} className="size-8 shrink-0" fallbackClassName="bg-primary/10 text-[11px] text-primary" />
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
                        className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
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
                      disabled={pending || !account.invitationsEnabled}
                      aria-label={`Resend invitation to ${invite.email}`}
                      onClick={() => run(`resend:${invite.id}`, async () => {
                        const result = await inviteWorkspaceMember(companyId, invite.email, invite.id)
                        if (result.ok) posthog.capture("workspace_member_invited", { resend: true })
                        return result
                      }, toast.error)}
                    >
                      {busy === `resend:${invite.id}` ? <Spinner /> : null}
                      Resend
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      disabled={pending}
                      aria-label={`Revoke invitation to ${invite.email}`}
                      onClick={() => run(`revoke:${invite.id}`, () => cancelWorkspaceInvitation(companyId, invite.id), toast.error)}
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
            <Button type="button" size="sm" variant="ghost" disabled={pending} onClick={() => setOffset(members.nextOffset!)}>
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
          setConfirmError("")
          run(
            "remove",
            () => removeWorkspaceMember(companyId, confirm.id),
            setConfirmError,
            () => setConfirm(null),
          )
        }}
        onCancel={() => setConfirm(null)}
      />
    </SettingsPanel>
  )
}
