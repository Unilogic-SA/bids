"use client"

import { useRouter } from "next/navigation"
import { useMemo, useState, useTransition } from "react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { saveCopy } from "@/lib/content/copy-actions"
import { COPY_KEYS, COPY_PAGES, copyTextProblem, normalizeCopyText, type CopyKey } from "@/lib/content/copy-keys"
import { publishContent } from "@/lib/content/publish-actions"

export type CopyFieldState = {
  key: CopyKey
  /** What the site shows now. */
  live: string
  /** The saved draft, when there is one. */
  draft: string | null
  publishing: boolean
}

export function CopyEditor({ fields, canPublish }: { fields: CopyFieldState[]; canPublish: boolean }) {
  return (
    <div className="flex flex-col gap-10">
      {COPY_PAGES.map((page) => {
        const own = fields.filter((field) => COPY_KEYS[field.key].page === page)
        return own.length > 0 ? <CopyGroup key={page} page={page} fields={own} canPublish={canPublish} /> : null
      })}
    </div>
  )
}

function CopyGroup({ page, fields, canPublish }: { page: string; fields: CopyFieldState[]; canPublish: boolean }) {
  const router = useRouter()
  const initial = useMemo(() => Object.fromEntries(fields.map((field) => [field.key, field.draft ?? field.live])) as Record<CopyKey, string>, [fields])
  const [values, setValues] = useState(initial)
  const [problems, setProblems] = useState<Partial<Record<CopyKey, string>>>({})
  const [message, setMessage] = useState("")
  const [notice, setNotice] = useState("")
  const [pending, startTransition] = useTransition()

  const edited = fields.filter((field) => normalizeCopyText(values[field.key]) !== normalizeCopyText(initial[field.key]))
  const localProblems = Object.fromEntries(
    fields.map((field) => [field.key, copyTextProblem(field.key, normalizeCopyText(values[field.key]))]).filter(([, problem]) => problem)
  ) as Partial<Record<CopyKey, string>>
  const hasProblem = Object.keys(localProblems).length > 0

  const save = (andPublish: boolean) => {
    setMessage("")
    setNotice("")
    setProblems({})
    startTransition(async () => {
      const changed = Object.fromEntries(edited.map((field) => [field.key, values[field.key]]))
      if (Object.keys(changed).length > 0) {
        const result = await saveCopy({ values: changed })
        if (!result.ok) {
          setMessage(result.message)
          if ("problems" in result && result.problems) setProblems(result.problems)
          return
        }
      }
      if (andPublish) {
        const published = await publishContent({})
        if (!published.ok) {
          setMessage(published.message)
          router.refresh()
          return
        }
        setNotice("Publishing. It should be live in about 6 to 8 minutes. Follow it on the Publish page.")
      } else {
        setNotice("Saved. It goes live when you publish.")
      }
      router.refresh()
    })
  }

  return (
    <section className="flex flex-col gap-5" aria-labelledby={`copy-${page}`}>
      <h3 id={`copy-${page}`} className="text-lg font-semibold">
        {page}
      </h3>
      {fields.map((field) => {
        const definition = COPY_KEYS[field.key]
        const value = values[field.key]
        const length = normalizeCopyText(value).length
        const problem = problems[field.key] ?? (length > definition.max ? `Keep it to ${definition.max} characters.` : null)
        const id = `copy-${field.key}`
        const control = {
          id,
          value,
          disabled: field.publishing || pending,
          "aria-invalid": problem ? true : undefined,
          "aria-describedby": `${id}-help`,
          className: "text-base md:text-sm",
          onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setValues((current) => ({ ...current, [field.key]: event.target.value })),
        }
        return (
          <div key={field.key} className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Label htmlFor={id}>{definition.label}</Label>
              {field.publishing ? <Badge variant="outline">Publishing</Badge> : field.draft !== null ? <Badge variant="outline">Saved, not live</Badge> : null}
              {field.live !== definition.default ? <Badge variant="secondary">Changed</Badge> : null}
            </div>
            {definition.multiline ? <Textarea rows={3} {...control} /> : <Input {...control} />}
            <div id={`${id}-help`} className="flex flex-wrap items-start justify-between gap-2 text-xs text-muted-foreground">
              <span className={problem ? "text-destructive" : undefined}>{problem ?? `${length} of ${definition.max} characters`}</span>
              {normalizeCopyText(value) !== definition.default ? (
                <button
                  type="button"
                  className="text-primary underline-offset-4 hover:underline disabled:opacity-50"
                  disabled={field.publishing || pending}
                  onClick={() => setValues((current) => ({ ...current, [field.key]: definition.default }))}
                >
                  Reset to default
                </button>
              ) : null}
            </div>
            {normalizeCopyText(value) !== definition.default ? <p className="text-xs text-muted-foreground">Default: {definition.default}</p> : null}
          </div>
        )
      })}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button type="button" disabled={pending || edited.length === 0 || hasProblem} onClick={() => save(false)}>
          Save
        </Button>
        <Button type="button" disabled={pending || hasProblem || !canPublish} onClick={() => save(true)}>
          {pending ? "Working…" : "Save and publish"}
        </Button>
      </div>
      {message ? (
        <p role="alert" className="text-sm text-destructive">
          {message}
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="text-sm text-muted-foreground">
          {notice}
        </p>
      ) : null}
    </section>
  )
}
