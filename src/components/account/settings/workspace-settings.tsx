"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { IconCheck, IconDoorExit } from "@tabler/icons-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { renameWorkspace } from "@/lib/auth/settings-actions"
import { removeWorkspaceMember } from "@/lib/workspace/invitation-actions"
import { workspaceLabel } from "@/lib/auth/account-state"
import { useWorkspace } from "@/components/workspace/workspace-provider"
import { useAccount } from "../account-provider"
import { useWorkspaceSwitch } from "../workspace-selector"
import { ConfirmDialog } from "./confirm-dialog"
import { SaveBar, SettingsLink, SettingsPanel, SettingsSection, useReportDirty, useSavedValue } from "./settings-layout"

const FORM = "settings-workspace-form"

export function WorkspaceSettings({ otherChanges }: { otherChanges: boolean }) {
  const { account, refreshAccount } = useAccount()
  const workspace = useWorkspace()
  const router = useRouter()
  const [savedName, setSavedName] = useSavedValue(account.status === "signed-in" ? account.workspace.name || "" : "")
  const [name, setName] = useState(savedName)
  const [error, setError] = useState("")
  const [nameError, setNameError] = useState("")
  const [saving, startSaving] = useTransition()
  const [leaving, setLeaving] = useState(false)
  const [leaveError, setLeaveError] = useState("")
  const [leavePending, startLeave] = useTransition()
  const { switchTo, pending: switching } = useWorkspaceSwitch()
  const owner = account.status === "signed-in" && account.workspace.role === "owner"
  const dirty = owner && name.trim() !== savedName.trim()
  useReportDirty("workspace", dirty)
  if (account.status !== "signed-in") return null
  const companyId = account.workspace.id

  const save = () => {
    if (!name.trim()) {
      setNameError("Enter a workspace name.")
      document.getElementById("settings-workspace-name")?.focus()
      return
    }
    const current = workspace.accountGuard()
    startSaving(async () => {
      try {
        const result = await renameWorkspace(companyId, name)
        if (!current()) return
        if (!result.ok) return setError(result.message)
        toast.success("Workspace saved")
        setName(name.trim())
        setSavedName(name.trim())
        refreshAccount()
      } catch {
        if (current()) setError("Workspace could not be renamed. Try again.")
      }
    })
  }

  const leave = () =>
    startLeave(async () => {
      setLeaveError("")
      if (!(await workspace.prepareToLeave())) {
        setLeaveError("A to-do could not be saved. Review your to-dos before leaving.")
        return
      }
      try {
        const result = await removeWorkspaceMember(companyId, account.user.id)
        if (!result.ok) {
          setLeaveError(result.message)
          return
        }
        setLeaving(false)
        refreshAccount()
        router.replace("/workspace")
        router.refresh()
      } catch {
        setLeaveError("You could not leave this workspace. Try again.")
      } finally {
        workspace.releaseSwitch()
      }
    })

  return (
    <SettingsPanel
      title="General"
      description="The shared space where your team’s bids and quotes live."
      footer={
        owner ? (
          <SaveBar
            form={FORM}
            dirty={dirty}
            saving={saving}
            error={error}
            onDiscard={() => {
              setName(savedName)
              setError("")
              setNameError("")
            }}
          />
        ) : undefined
      }
    >
      <SettingsSection title="Details" labelledBy="settings-workspace-details">
        <form
          id={FORM}
          className="grid max-w-md gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            if (dirty && !saving) save()
          }}
        >
          <Field data-invalid={Boolean(nameError) || undefined}>
            <FieldLabel htmlFor="settings-workspace-name">Workspace name</FieldLabel>
            {owner ? (
              <Input
                id="settings-workspace-name"
                maxLength={100}
                value={name}
                placeholder="Your workspace"
                disabled={saving}
                aria-invalid={Boolean(nameError) || undefined}
                aria-describedby={nameError ? "settings-workspace-name-error" : undefined}
                onChange={(event) => {
                  setName(event.target.value)
                  setError("")
                  setNameError("")
                }}
              />
            ) : (
              <Input id="settings-workspace-name" readOnly value={workspaceLabel(account.workspace.name)} className="bg-muted/50 text-muted-foreground" />
            )}
            {nameError ? <FieldError id="settings-workspace-name-error">{nameError}</FieldError> : null}
            <p className="text-xs text-muted-foreground">
              {owner ? "Everyone in the workspace sees this name." : "Only the workspace owner can rename it."}
              {account.workspace.quotesEnabled ? (
                <>
                  {" "}The business name and logo on quotes are set in <SettingsLink to="quotes">Quotes settings</SettingsLink>.
                </>
              ) : null}
            </p>
          </Field>
          <div className="grid gap-1.5">
            <span className="text-sm leading-none font-medium">Your role</span>
            <div className="flex items-center gap-2">
              <Badge variant="secondary">{owner ? "Owner" : "Member"}</Badge>
              <span className="text-xs text-muted-foreground">
                {owner ? "You can rename the workspace, invite and remove members, and change quote settings." : "You can see and edit every bid in this workspace."}
              </span>
            </div>
          </div>
        </form>
      </SettingsSection>

      {account.workspaces.length > 1 ? (
        <SettingsSection
          title="Your workspaces"
          description="Switch to work on another workspace’s bids and quotes. Each workspace keeps its own data."
          labelledBy="settings-workspace-list"
        >
          <ul className="divide-y rounded-lg border">
            {account.workspaces.map((item) => {
              const current = item.id === account.workspace.id
              return (
                <li key={item.id} className="flex items-center gap-3 px-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{workspaceLabel(item.name)}</p>
                    <p className="text-xs text-muted-foreground">{item.role === "owner" ? "Owner" : "Member"}</p>
                  </div>
                  {current ? (
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <IconCheck className="size-3.5" aria-hidden="true" />
                      Current
                    </span>
                  ) : (
                    <Button
                      type="button"
                      disabled={switching || otherChanges || dirty}
                      onClick={() => switchTo(item.id)}
                      aria-label={`Switch to ${workspaceLabel(item.name)}`}
                    >
                      Switch
                    </Button>
                  )}
                </li>
              )
            })}
          </ul>
          {switching ? (
            <p role="status" className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Spinner className="size-3.5" />
              Switching workspace…
            </p>
          ) : otherChanges || dirty ? (
            <p className="text-xs text-muted-foreground">Save or discard your changes before switching.</p>
          ) : null}
        </SettingsSection>
      ) : null}

      {!owner ? (
        <SettingsSection
          title="Leave workspace"
          description="You’ll lose access to this workspace’s bids and quotes. The owner can invite you again."
          labelledBy="settings-workspace-leave"
        >
          <Button type="button" variant="outline" className="w-fit text-destructive hover:text-destructive" onClick={() => setLeaving(true)}>
            <IconDoorExit />
            Leave workspace
          </Button>
        </SettingsSection>
      ) : null}

      <ConfirmDialog
        open={leaving}
        title={`Leave ${workspaceLabel(account.workspace.name)}?`}
        description="You’ll lose access to its bids and quotes straight away. Your other workspaces are not affected."
        confirm="Leave workspace"
        pending={leavePending}
        error={leaveError}
        onConfirm={leave}
        onCancel={() => {
          setLeaving(false)
          setLeaveError("")
        }}
      />
    </SettingsPanel>
  )
}
