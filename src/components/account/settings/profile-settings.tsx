"use client"

import { useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { IconLogout, IconMail, IconPhoto, IconTrash } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"
import { removeProfilePhoto, updateCustomerName, updateProfilePhoto } from "@/lib/auth/settings-actions"
import { AVATAR_SOURCE_MAX_BYTES, AVATAR_SOURCE_TYPES } from "@/lib/profile/avatar"
import { UserAvatar } from "../user-avatar"
import { AvatarCropDialog } from "./avatar-crop-dialog"
import { ConfirmDialog } from "./confirm-dialog"
import { requestCustomerRecovery } from "@/lib/auth/actions"
import { useCustomerSignOut } from "@/components/account/account-menu"
import { initialCustomerActionState } from "@/lib/auth/account-state"
import { useWorkspace } from "@/components/workspace/workspace-provider"
import { useAccount } from "../account-provider"
import { SaveBar, SettingsLink, SettingsPanel, SettingsSection, useReportDirty, useSavedValue, useSettingsNavigate } from "./settings-layout"

const FORM = "settings-profile-form"

export function ProfileSettings() {
  const { account, refreshAccount } = useAccount()
  const workspace = useWorkspace()
  const router = useRouter()
  const [savedName, setSavedName] = useSavedValue(account.status === "signed-in" ? account.profile.displayName || "" : "")
  const [name, setName] = useState(savedName)
  const [error, setError] = useState("")
  const [saving, startSaving] = useTransition()
  const [sending, startSending] = useTransition()
  const { signOut, pending: signingOut } = useCustomerSignOut()
  const dirty = name.trim() !== savedName.trim()
  useReportDirty("profile", dirty)
  if (account.status !== "signed-in") return null

  const save = () => {
    const current = workspace.accountGuard()
    startSaving(async () => {
      try {
        const result = await updateCustomerName(account.user.id, name)
        if (!current()) return
        if (!result.ok) return setError(result.message)
        toast.success("Profile saved")
        setName(name.trim())
        setSavedName(name.trim())
        refreshAccount()
        router.refresh()
      } catch {
        if (current()) setError("Your name could not be saved. Try again.")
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
        if (result.status === "sent") toast.success(`Reset link sent to ${account.user.email}`)
        else toast.error(result.message || "The reset email could not be sent. Try again.")
      } catch {
        toast.error("The reset email could not be sent. Try again.")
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
          error={error}
          onDiscard={() => {
            setName(savedName)
            setError("")
          }}
        />
      }
    >
      <ProfilePhoto />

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
              onChange={(event) => {
                setName(event.target.value)
                setError("")
              }}
            />
            <p className="text-xs text-muted-foreground">Shown to teammates on bids, quotes and activity.</p>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="settings-email">Email</Label>
            <Input id="settings-email" readOnly value={account.user.email} className="bg-muted/50 text-muted-foreground" />
            <p className="text-xs text-muted-foreground">You sign in with this address. It can’t be changed here.</p>
          </div>
        </form>
      </SettingsSection>

      <SettingsSection
        title="Password"
        description="We’ll email you a secure link to choose a new password. Your current password keeps working until you do."
        labelledBy="settings-profile-password"
      >
        <Button type="button" disabled={sending} onClick={sendReset}>
          {sending ? <Spinner /> : <IconMail />}
          {sending ? "Sending…" : "Email me a reset link"}
        </Button>
      </SettingsSection>

      <SettingsSection title="Session" description="Signs you out of OpenBids in this browser only." labelledBy="settings-profile-session">
        <Button type="button" variant="outline" disabled={signingOut} onClick={signOut}>
          {signingOut ? <Spinner /> : <IconLogout />}
          {signingOut ? "Signing out…" : "Sign out"}
        </Button>
      </SettingsSection>
    </SettingsPanel>
  )
}

/**
 * The person's own photo, shown to them and their teammates in place of their
 * initials. Saves on its own, separate from the name form. The business logo
 * that prints on quotes is a workspace setting, so this links to it.
 */
function ProfilePhoto() {
  const { account, refreshAccount } = useAccount()
  const workspace = useWorkspace()
  const router = useRouter()
  const navigate = useSettingsNavigate()
  const input = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [removeError, setRemoveError] = useState("")
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [removing, startRemoving] = useTransition()
  // Shown at once after a change, before the account reloads.
  const [shown, setShown] = useState<{ url: string | null } | null>(null)
  const accountPhoto = account.status === "signed-in" ? account.profile.avatarUrl : null
  if (shown && shown.url === accountPhoto) setShown(null)
  if (account.status !== "signed-in") return null
  const userId = account.user.id
  const name = account.profile.displayName?.trim() || account.user.email
  const photo = shown ? shown.url : account.profile.avatarUrl
  const quotes = Boolean(account.workspace.quotesEnabled)

  const pick = (picked: File | undefined) => {
    if (input.current) input.current.value = ""
    if (!picked) return
    if (!(AVATAR_SOURCE_TYPES as readonly string[]).includes(picked.type)) return void toast.error("Use a JPEG, PNG or WebP photo.")
    if (picked.size > AVATAR_SOURCE_MAX_BYTES) return void toast.error("Use a photo smaller than 15 MB.")
    setFile(picked)
  }

  const upload = async (blob: Blob) => {
    const current = workspace.accountGuard()
    const form = new FormData()
    form.set("photo", blob, blob.type === "image/webp" ? "photo.webp" : "photo.jpg")
    try {
      const result = await updateProfilePhoto(userId, form)
      if (!current()) return null
      if (!result.ok) return result.message
      setShown({ url: result.avatarUrl })
      setFile(null)
      toast.success(result.message)
      refreshAccount()
      router.refresh()
      return null
    } catch {
      return "Your photo could not be saved. Try again."
    }
  }

  const remove = () => {
    const current = workspace.accountGuard()
    startRemoving(async () => {
      try {
        const result = await removeProfilePhoto(userId)
        if (!current()) return
        if (!result.ok) return setRemoveError(result.message)
        setShown({ url: null })
        setConfirmRemove(false)
        refreshAccount()
        router.refresh()
        toast.success(result.message)
      } catch {
        if (current()) setRemoveError("Your photo could not be removed. Try again.")
      }
    })
  }

  return (
    <SettingsSection
      title="Photo"
      description={
        quotes && navigate ? (
          <>
            Shown to your team instead of your initials. Your business logo for quotes is set in{" "}
            <SettingsLink to="quotes">Quotes settings</SettingsLink>.
          </>
        ) : (
          "Shown to your team instead of your initials."
        )
      }
      labelledBy="settings-profile-photo"
    >
      <div className="flex flex-wrap items-center gap-4">
        <UserAvatar name={name} src={photo} className="size-16" fallbackClassName="bg-primary/10 text-lg text-primary" label={photo ? "Your photo" : undefined} />
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={input}
            type="file"
            accept={AVATAR_SOURCE_TYPES.join(",")}
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(event) => pick(event.target.files?.[0])}
          />
          <Button type="button" variant="outline" disabled={removing} onClick={() => input.current?.click()}>
            <IconPhoto />
            {photo ? "Change photo" : "Upload photo"}
          </Button>
          {photo ? (
            <Button type="button" variant="ghost" className="text-muted-foreground" disabled={removing} onClick={() => {
                setRemoveError("")
                setConfirmRemove(true)
              }}>
              <IconTrash />
              Remove
            </Button>
          ) : null}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">JPEG, PNG or WebP. You can centre and zoom it before saving.</p>
      <AvatarCropDialog file={file} onCancel={() => setFile(null)} onSave={upload} />
      <ConfirmDialog
        open={confirmRemove}
        title="Remove your photo?"
        description="Your initials show again everywhere your photo appears."
        confirm="Remove photo"
        pending={removing}
        error={removeError}
        onConfirm={remove}
        onCancel={() => setConfirmRemove(false)}
      />
    </SettingsSection>
  )
}
