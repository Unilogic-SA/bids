"use client"

import { useState } from "react"

import { NoticeBar } from "@/components/notice/notice-bar"
import { Button } from "@/components/ui/button"
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { saveNotice } from "@/lib/notice/admin-actions"
import { NOTICE_KINDS, NOTICE_LIMIT, noticeLink, type NoticeKind } from "@/lib/notice/notice"
import { cn } from "@/lib/utils"
import { ADMIN_CARD, AdminSection } from "./parts"
import { SaveBar, useWarnUnsaved } from "./save-bar"
import { useAdminAction } from "./use-admin-action"

export type NoticeDraft = { enabled: boolean; kind: NoticeKind; message: string; link: string }
const KIND_LABELS: Record<NoticeKind, string> = { outage: "Outage", update: "Update", special: "Special" }

/** The notice, as visitors see it, with one Save for all of it. */
export function NoticeEditor({ saved }: { saved: NoticeDraft }) {
  const [draft, setDraft] = useState(saved)
  const { pending, run } = useAdminAction()
  const change = (values: Partial<NoticeDraft>) => setDraft((current) => ({ ...current, ...values }))

  const unsaved = draft.enabled !== saved.enabled || draft.kind !== saved.kind || draft.message.trim() !== saved.message || draft.link.trim() !== saved.link
  const length = draft.message.trim().length
  const messageProblem = !length ? "Write the message first." : length > NOTICE_LIMIT ? `Keep it under ${NOTICE_LIMIT} characters.` : null
  const linkProblem = draft.link.trim() && !noticeLink(draft.link) ? "Start with / for a page here, or https:// for another site." : null
  useWarnUnsaved(unsaved)

  const done = draft.enabled ? "Saved. The notice is on." : saved.enabled ? "Saved. The notice is off." : "Saved. The notice is still off."

  return (
    <>
      <FieldGroup className={cn(ADMIN_CARD, "max-w-3xl gap-6 p-4 md:p-6")}>
        <Field orientation="horizontal" className="gap-6">
          <FieldContent>
            <FieldLabel htmlFor="notice-on">Show the notice</FieldLabel>
            <FieldDescription>At the top of the site, for everyone, signed in or not.</FieldDescription>
          </FieldContent>
          <Switch id="notice-on" checked={draft.enabled} disabled={pending} onCheckedChange={(enabled) => change({ enabled })} />
        </Field>
        <Field>
          <FieldLabel id="notice-kind">Type</FieldLabel>
          <ToggleGroup
            type="single"
            variant="outline"
            spacing={0}
            aria-labelledby="notice-kind"
            value={draft.kind}
            disabled={pending}
            onValueChange={(kind) => kind && change({ kind: kind as NoticeKind })}
          >
            {NOTICE_KINDS.map((kind) => (
              <ToggleGroupItem key={kind} value={kind} className="px-3! pointer-coarse:h-10">
                {KIND_LABELS[kind]}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </Field>
        <Field data-invalid={messageProblem ? true : undefined}>
          <FieldLabel htmlFor="notice-message">Message</FieldLabel>
          <Textarea
            id="notice-message"
            rows={3}
            value={draft.message}
            disabled={pending}
            aria-invalid={messageProblem ? true : undefined}
            aria-describedby="notice-message-help"
            onChange={(event) => change({ message: event.target.value.replace(/\n/g, " ") })}
          />
          <div id="notice-message-help">
            {messageProblem ? (
              <FieldError className="text-xs">{messageProblem}</FieldError>
            ) : (
              <FieldDescription className="text-xs tabular-nums">
                {length} of {NOTICE_LIMIT} characters
              </FieldDescription>
            )}
          </div>
        </Field>
        <Field data-invalid={linkProblem ? true : undefined}>
          <FieldLabel htmlFor="notice-link">Link (optional)</FieldLabel>
          <Input
            id="notice-link"
            value={draft.link}
            placeholder="/services"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={300}
            disabled={pending}
            aria-invalid={linkProblem ? true : undefined}
            aria-describedby="notice-link-help"
            onChange={(event) => change({ link: event.target.value })}
          />
          <div id="notice-link-help">
            {linkProblem ? <FieldError className="text-xs">{linkProblem}</FieldError> : <FieldDescription className="text-xs">Adds “Find out more” after the message.</FieldDescription>}
          </div>
        </Field>
      </FieldGroup>
      <AdminSection title="Preview" className="max-w-3xl">
        <div className={cn(ADMIN_CARD, "overflow-hidden")}>
          <NoticeBar notice={{ kind: draft.kind, message: draft.message.trim() || "Your message", link: noticeLink(draft.link) }} className="border-b-0 pr-4" />
        </div>
        <p className="text-xs text-muted-foreground">People can close it. It comes back for them when you save a change.</p>
      </AdminSection>
      <SaveBar status={unsaved ? "Not saved yet" : saved.enabled ? "The notice is on" : "The notice is off"}>
        <Button type="button" disabled={pending || !unsaved || Boolean(messageProblem || linkProblem)} onClick={() => run(() => saveNotice(draft), { done })}>
          {pending ? <Spinner data-icon="inline-start" /> : null}
          Save
        </Button>
      </SaveBar>
    </>
  )
}
