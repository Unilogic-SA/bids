"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { IconLogout, IconMail } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"
import { updateCustomerName } from "@/lib/auth/settings-actions"
import { requestCustomerRecovery } from "@/lib/auth/actions"
import { useCustomerSignOut } from "@/components/account/account-menu"
import { initialCustomerActionState } from "@/lib/auth/account-state"
import { useWorkspace } from "@/components/workspace/workspace-provider"
import { useAccount } from "../account-provider"
import { InlineStatus, SaveBar, SettingsPanel, SettingsSection, useReportDirty, type SaveStatus } from "./settings-layout"

const FORM = "settings-profile-form"

export function ProfileSettings() {
  const { account, refreshAccount } = useAccount()
  const workspace = useWorkspace()
  const router = useRouter()
  const savedName = account.status === "signed-in" ? account.profile.displayName || "" : ""
  const [name, setName] = useState(savedName)
  const [status, setStatus] = useState<SaveStatus>(null)
  const [saving, startSaving] = useTransition()
  const [reset, setReset] = useState<SaveStatus>(null)
  const [sending, startSending] = useTransition()
  const { signOut, pending: signingOut, error: signOutError } = useCustomerSignOut()
  const dirty = name.trim() !== savedName.trim()
  useReportDirty("profile", dirty)
  if (account.status !== "signed-in") return null

  const save = () => {
    const current = workspace.accountGuard()
    startSaving(async () => {
      try {
        const result = await updateCustomerName(account.user.id, name)
        if (!current()) return
        setStatus({ kind: result.ok ? "saved" : "error", message: result.ok ? "Profile saved" : result.message })
        if (result.ok) {
          setName(name.trim())
          refreshAccount()
          router.refresh()
        }
      } catch {
        if (current()) setStatus({ kind: "error", message: "Your name could not be saved. Retry." })
      }
    })
  }

  const sendReset = () =>
    startSending(async () => {
      try {
        const form = new FormData()
        form.set("email", account.user.email)
        form.set("next", "/workspace")
        const result = await requestCustomerRecovery(initialCustomerActionState, form)
        setReset(
          result.status === "sent"
            ? { kind: "saved", message: `Reset link sent to ${account.user.email}.` }
            : { kind: "error", message: result.message || "The reset email could not be sent. Retry." },
        )
      } catch {
        setReset({ kind: "error", message: "The reset email could not be sent. Retry." })
      }
    })

  return (
    <SettingsPanel
      title="Profile"
      description="How you appear to your team, and how you sign in."
      footer={
        <SaveBar
          form={FORM}
          dirty={dirty}
          saving={saving}
          status={status}
          onDiscard={() => {
            setName(savedName)
            setStatus(null)
          }}
        />
      }
    >
      <SettingsSection title="Personal details" labelledBy="settings-profile-details">
        <form
          id={FORM}
          className="grid max-w-md gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            if (dirty && !saving) save()
          }}
        >
          <div className="grid gap-1.5">
            <Label htmlFor="settings-display-name">Display name</Label>
            <Input
              id="settings-display-name"
              autoComplete="name"
              maxLength={100}
              value={name}
              placeholder="Your name"
              disabled={saving}
              className="h-10 md:h-8"
              onChange={(event) => {
                setName(event.target.value)
                setStatus(null)
              }}
            />
            <p className="text-xs text-muted-foreground">Shown to teammates on bids, quotes and activity.</p>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="settings-email">Email</Label>
            <Input id="settings-email" readOnly value={account.user.email} className="h-10 bg-muted/50 text-muted-foreground md:h-8" />
            <p className="text-xs text-muted-foreground">You sign in with this address. It can’t be changed here.</p>
          </div>
        </form>
      </SettingsSection>

      <SettingsSection
        title="Password"
        description="We’ll email you a secure link to choose a new password. Your current password keeps working until you do."
        labelledBy="settings-profile-password"
      >
        <div className="space-y-3">
          <Button type="button" variant="outline" className="h-10 md:h-8" disabled={sending} onClick={sendReset}>
            {sending ? <Spinner /> : <IconMail />}
            {sending ? "Sending…" : "Email me a reset link"}
          </Button>
          <InlineStatus status={reset} />
        </div>
      </SettingsSection>

      <SettingsSection title="Session" description="Signs you out of OpenBids in this browser only." labelledBy="settings-profile-session">
        <div className="space-y-3">
          <Button type="button" variant="outline" className="h-10 md:h-8" disabled={signingOut} onClick={signOut}>
            {signingOut ? <Spinner /> : <IconLogout />}
            {signingOut ? "Signing out…" : "Sign out"}
          </Button>
          {signOutError ? <InlineStatus status={{ kind: "error", message: signOutError }} /> : null}
        </div>
      </SettingsSection>
    </SettingsPanel>
  )
}
