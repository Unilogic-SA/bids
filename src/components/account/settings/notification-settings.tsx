"use client"

import { useCallback, useEffect, useState } from "react"
import { IconRefresh } from "@tabler/icons-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field, FieldContent, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { useWorkspace } from "@/components/workspace/workspace-provider"
import { ACTIVITY_CHANGED_EVENT, LEAD_HOURS, leadLabel, type ActivityPreferences, type LeadHours } from "@/lib/activity/types"
import { fetchAgain } from "@/lib/read-again"
import { SaveBar, SettingsPanel, SettingsSection, useReportDirty, type SaveStatus } from "./settings-layout"

const FORM = "settings-notifications-form"
type Toggle = Exclude<keyof ActivityPreferences, "leadHours">

const same = (a: ActivityPreferences, b: ActivityPreferences) =>
  a.changes === b.changes && a.cancellations === b.cancellations && a.reminders === b.reminders && a.briefings === b.briefings && a.todos === b.todos && a.leadHours === b.leadHours

/**
 * Personal notification preferences for the open workspace. Every category is
 * something a bid team has to act on; the rest of OpenBids stays quiet.
 */
export function NotificationSettings({ companyId }: { companyId: string }) {
  const workspace = useWorkspace()
  const [saved, setSaved] = useState<ActivityPreferences | null>(null)
  const [draft, setDraft] = useState<ActivityPreferences | null>(null)
  const [failed, setFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState<SaveStatus>(null)
  const dirty = Boolean(saved && draft && !same(saved, draft))
  useReportDirty("notifications", dirty)

  const load = useCallback(async () => {
    setFailed(false)
    try {
      const response = await fetchAgain(`/api/activity?company=${companyId}&view=preferences`, { cache: "no-store", credentials: "same-origin" })
      if (!response.ok) throw new Error()
      const value = (await response.json()) as ActivityPreferences
      setSaved(value)
      setDraft(value)
    } catch {
      setFailed(true)
    }
  }, [companyId])
  useEffect(() => {
    const id = window.setTimeout(() => void load(), 0)
    return () => window.clearTimeout(id)
  }, [load])

  const save = async () => {
    if (!draft || saving) return
    const current = workspace.accountGuard()
    setSaving(true)
    try {
      const response = await fetch("/api/activity", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "preferences", companyId, ...draft }),
      })
      if (!current()) return
      if (!response.ok) throw new Error()
      setSaved(draft)
      setStatus({ kind: "saved", message: "Notification settings saved" })
      window.dispatchEvent(new Event(ACTIVITY_CHANGED_EVENT))
    } catch {
      if (current()) setStatus({ kind: "error", message: "Notification settings could not be saved. Retry." })
    } finally {
      setSaving(false)
    }
  }

  const set = (patch: Partial<ActivityPreferences>) => {
    setDraft((value) => (value ? { ...value, ...patch } : value))
    setStatus(null)
  }
  const row = (key: Toggle, title: string, description: string) =>
    draft ? (
      <Field orientation="horizontal" className="gap-6">
        <FieldContent>
          <FieldLabel htmlFor={`notify-${key}`} className="text-sm font-medium">
            {title}
          </FieldLabel>
          <FieldDescription>{description}</FieldDescription>
        </FieldContent>
        <Switch id={`notify-${key}`} checked={draft[key]} disabled={saving} onCheckedChange={(value) => set({ [key]: value })} />
      </Field>
    ) : null

  return (
    <SettingsPanel
      title="Notifications"
      description="What earns a place in your notifications bell for this workspace. Teammates choose their own."
      footer={
        draft ? (
          <SaveBar
            form={FORM}
            dirty={dirty}
            saving={saving}
            status={status}
            onDiscard={() => {
              setDraft(saved)
              setStatus(null)
            }}
          />
        ) : null
      }
    >
      {!draft ? (
        failed ? (
          <Alert>
            <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
              <span>Notification settings could not be loaded. Check your connection and retry.</span>
              <Button size="sm" onClick={() => void load()}>
                <IconRefresh />
                Retry
              </Button>
            </AlertDescription>
          </Alert>
        ) : (
          <div className="max-w-xl space-y-6" aria-busy="true">
            <span className="sr-only" role="status">
              Loading notification settings…
            </span>
            {[1, 2].map((value) => (
              <div key={value} className="space-y-4" aria-hidden="true">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
              </div>
            ))}
          </div>
        )
      ) : (
        <form
          id={FORM}
          className="max-w-xl space-y-8"
          onSubmit={(event) => {
            event.preventDefault()
            if (dirty) void save()
          }}
        >
          <SettingsSection
            title="Tender changes"
            description="When the official source changes a tender you’ve saved."
            labelledBy="settings-notify-changes"
          >
            <FieldGroup className="gap-5">
              {row("changes", "Closing date changes", "When a closing date moves earlier or is extended. Clears once anyone on the team accepts the new date on the bid.")}
              {row("cancellations", "Cancellations and withdrawals", "When the buyer cancels or withdraws a tender you’re pursuing.")}
            </FieldGroup>
          </SettingsSection>

          <SettingsSection
            title="Reminders"
            description="Only for bids in Reviewing, Preparing or Ready. Tenders that are only saved stay quiet."
            labelledBy="settings-notify-reminders"
          >
            <FieldGroup className="gap-5">
              {row("reminders", "Closing deadlines", "Before submissions close, and once more if the closing time passes before you record a submission.")}
              {row("briefings", "Compulsory briefings", "Before a compulsory briefing. Clears when it’s marked attended on the bid.")}
              <Field orientation="horizontal" className="gap-6" data-disabled={!draft.reminders && !draft.briefings}>
                <FieldContent>
                  <FieldLabel htmlFor="notify-lead" className="text-sm font-medium">
                    Remind me
                  </FieldLabel>
                  <FieldDescription>How far ahead closing and briefing reminders appear.</FieldDescription>
                </FieldContent>
                <Select
                  value={String(draft.leadHours)}
                  disabled={saving || (!draft.reminders && !draft.briefings)}
                  onValueChange={(value) => set({ leadHours: Number(value) as LeadHours })}
                >
                  <SelectTrigger id="notify-lead" className="w-36 shrink-0">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent align="end">
                    {LEAD_HOURS.map((hours) => (
                      <SelectItem key={hours} value={String(hours)}>
                        {leadLabel(hours)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </FieldGroup>
          </SettingsSection>

          <SettingsSection
            title="To-dos"
            description="Only your own to-dos on bids that are still open."
            labelledBy="settings-notify-todos"
          >
            <FieldGroup className="gap-5">
              {row("todos", "To-dos assigned to me and due", "When someone else assigns you a to-do, and from the day one of your to-dos is due until you tick it off.")}
            </FieldGroup>
          </SettingsSection>

          <p className="border-t pt-6 text-xs leading-5 text-muted-foreground">
            Notifications appear in the bell at the top of OpenBids. They aren’t sent by email.
          </p>
        </form>
      )}
    </SettingsPanel>
  )
}
