"use client"

import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import { IconAlertCircle, IconCircleCheck } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"
import type { SettingsTab } from "@/components/app-shell/settings-context"

/** Lets each settings group report unsaved edits to the dialog around it. */
export const SettingsDirtyContext = createContext<(section: SettingsTab, dirty: boolean) => void>(() => {})

/**
 * Opens another group in the same settings dialog, so related settings can
 * link to each other (Profile photo to the Quotes logo and back). Null outside
 * the dialog, where such links are hidden.
 */
export const SettingsNavigateContext = createContext<((section: SettingsTab) => void) | null>(null)

export function useSettingsNavigate() {
  return useContext(SettingsNavigateContext)
}

/** A quiet inline link to another settings group. */
export function SettingsLink({ to, children }: { to: SettingsTab; children: ReactNode }) {
  const navigate = useSettingsNavigate()
  if (!navigate) return <>{children}</>
  return (
    // A link, not a button, so it still works inside a read-only (disabled) fieldset.
    <a
      href={`#settings-${to}`}
      onClick={(event) => {
        event.preventDefault()
        navigate(to)
      }}
      className="font-medium text-primary underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none"
    >
      {children}
    </a>
  )
}

export function useReportDirty(section: SettingsTab, dirty: boolean) {
  const report = useContext(SettingsDirtyContext)
  useEffect(() => {
    report(section, dirty)
    return () => report(section, false)
  }, [report, section, dirty])
}

/**
 * The last saved value. A save counts at once, not when the account has
 * reloaded, so the form never calls a finished save "Unsaved changes".
 */
export function useSavedValue(loaded: string) {
  const [saved, setSaved] = useState<string | null>(null)
  if (saved !== null && saved === loaded) setSaved(null)
  return [saved ?? loaded, setSaved] as const
}

/**
 * One settings group: a fixed header, a scrolling body and, for groups that
 * save as a whole, a footer that always sits in the same place. On a phone held
 * sideways all three scroll together.
 */
export function SettingsPanel({
  title,
  description,
  children,
  footer,
}: {
  title: string
  description: string
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col short:block short:overflow-y-auto short:overscroll-contain">
      <header className="hidden shrink-0 border-b px-6 pt-5 pb-4 pr-12 md:block">
        <h2 className="font-heading text-base font-medium tracking-tight">{title}</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-background short:overflow-visible px-4 py-5 md:px-6 md:py-6">
        <p className="mb-5 text-sm text-muted-foreground md:hidden">{description}</p>
        <div className="space-y-4">{children}</div>
      </div>
      {footer}
    </div>
  )
}

/** A titled block inside a group. Blocks are separated by a rule, not boxed. */
export function SettingsSection({
  title,
  description,
  children,
  className,
  labelledBy,
}: {
  title: string
  description?: ReactNode
  children: ReactNode
  className?: string
  labelledBy?: string
}) {
  return (
    <section aria-labelledby={labelledBy} className={cn("mt-4 space-y-4 rounded-xl bg-card p-4 ring-1 ring-foreground/10 first:mt-0 md:p-5", className)}>
      <div className="space-y-1">
        <h3 id={labelledBy} className="font-heading text-base font-medium">
          {title}
        </h3>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {children}
    </section>
  )
}

export type SaveStatus = { kind: "saved"; message: string } | { kind: "error"; message: string } | null

/**
 * The one place a group's changes are saved. Save stays disabled until
 * something changes; Discard appears only when there is something to undo.
 */
export function SaveBar({
  form,
  dirty,
  saving,
  status,
  onDiscard,
  label = "Save changes",
  blocked,
}: {
  form: string
  dirty: boolean
  saving: boolean
  status: SaveStatus
  onDiscard: () => void
  label?: string
  /** A reason saving is not possible yet, shown in place of the status. */
  blocked?: string
}) {
  const message = blocked && dirty ? { kind: "error" as const, message: blocked } : dirty && status?.kind !== "error" ? null : status
  return (
    <footer className="flex shrink-0 items-center gap-3 border-t bg-card px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-6">
      <div className="min-w-0 flex-1 text-xs" aria-live="polite">
        {message?.kind === "error" ? (
          <p role="alert" className="flex items-start gap-1.5 text-destructive">
            <IconAlertCircle className="mt-px size-3.5 shrink-0" aria-hidden="true" />
            <span className="wrap-anywhere">{message.message}</span>
          </p>
        ) : message?.kind === "saved" ? (
          <p className="flex items-center gap-1.5 text-muted-foreground">
            <IconCircleCheck className="size-3.5 shrink-0 text-success" aria-hidden="true" />
            {message.message}
          </p>
        ) : dirty ? (
          <p className="text-muted-foreground">Unsaved changes</p>
        ) : null}
      </div>
      {dirty ? (
        <Button type="button" variant="ghost" disabled={saving} onClick={onDiscard}>
          Discard
        </Button>
      ) : null}
      <Button type="submit" form={form} disabled={!dirty || saving || Boolean(blocked)}>
        {saving ? <Spinner /> : null}
        {saving ? "Saving…" : label}
      </Button>
    </footer>
  )
}

/** Feedback for an action that takes effect at once, shown beside it. */
export function InlineStatus({ status, className }: { status: SaveStatus; className?: string }) {
  if (!status) return null
  return status.kind === "error" ? (
    <p role="alert" className={cn("flex items-start gap-1.5 text-xs text-destructive", className)}>
      <IconAlertCircle className="mt-px size-3.5 shrink-0" aria-hidden="true" />
      <span className="wrap-anywhere">{status.message}</span>
    </p>
  ) : (
    <p role="status" className={cn("flex items-start gap-1.5 text-xs text-muted-foreground", className)}>
      <IconCircleCheck className="mt-px size-3.5 shrink-0 text-success" aria-hidden="true" />
      <span className="wrap-anywhere">{status.message}</span>
    </p>
  )
}
