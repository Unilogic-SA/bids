"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useMemo, useState, useTransition, type ChangeEvent } from "react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { saveCopy } from "@/lib/content/copy-actions"
import { COPY_KEYS, COPY_PAGES, copyTextProblem, normalizeCopyText, type CopyKey } from "@/lib/content/copy-keys"
import { publishContent } from "@/lib/content/publish-actions"
import { cn } from "@/lib/utils"
import { ADMIN_CARD } from "./parts"
import { SaveBar, useWarnUnsaved } from "./save-bar"

export type CopyFieldState = {
  key: CopyKey
  /** What the site shows now. */
  live: string
  /** The saved draft, when there is one. */
  draft: string | null
  publishing: boolean
}
type Problems = Partial<Record<CopyKey, string>>

const OFFLINE = "That didn't go through. Check your connection and try again."

/** Every editable line on the public site, by page, with one Save for all of them. */
export function CopyEditor({ fields, canPublish }: { fields: CopyFieldState[]; canPublish: boolean }) {
  const router = useRouter()
  const initial = useMemo(() => Object.fromEntries(fields.map((field) => [field.key, field.draft ?? field.live])) as Record<CopyKey, string>, [fields])
  const [values, setValues] = useState(initial)
  const [refused, setRefused] = useState<Problems>({})
  const [pending, startTransition] = useTransition()
  const pages = COPY_PAGES.filter((page) => fields.some((field) => COPY_KEYS[field.key].page === page))

  const edited = fields.filter((field) => normalizeCopyText(values[field.key]) !== normalizeCopyText(initial[field.key]))
  const problems: Problems = { ...refused }
  for (const field of fields) {
    const problem = copyTextProblem(field.key, normalizeCopyText(values[field.key]))
    if (problem) problems[field.key] = problem
  }
  const hasProblem = fields.some((field) => copyTextProblem(field.key, normalizeCopyText(values[field.key])))
  const drafts = fields.filter((field) => field.draft !== null && !field.publishing).length
  useWarnUnsaved(edited.length > 0)

  const change = (key: CopyKey, text: string) => {
    setValues((current) => ({ ...current, [key]: text }))
    setRefused((current) => (current[key] ? { ...current, [key]: undefined } : current))
  }

  const save = (andPublish: boolean) =>
    startTransition(async () => {
      try {
        if (edited.length > 0) {
          const result = await saveCopy({ values: Object.fromEntries(edited.map((field) => [field.key, values[field.key]])) })
          if (!result.ok) {
            toast.error(result.message)
            if ("problems" in result && result.problems) setRefused(result.problems)
            return
          }
        }
        if (andPublish) {
          const published = await publishContent({})
          if (published.ok) toast.success("Publishing. It's live in about 6 to 8 minutes.")
          else toast.error(published.message)
        } else toast.success("Saved. It goes live when you publish.")
        router.refresh()
      } catch {
        toast.error(OFFLINE)
      }
    })

  return (
    <>
      <Tabs defaultValue={pages[0]} className="gap-4">
        <div className="no-scrollbar -mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
          <TabsList className="pointer-coarse:h-10!">
            {pages.map((page) => {
              const own = fields.filter((field) => COPY_KEYS[field.key].page === page)
              const wrong = own.some((field) => problems[field.key])
              const touched = own.some((field) => edited.includes(field))
              return (
                <TabsTrigger key={page} value={page} className="gap-1.5 px-3">
                  {page}
                  {wrong || touched ? (
                    <span className={cn("size-1.5 rounded-full", wrong ? "bg-destructive" : "bg-primary")}>
                      <span className="sr-only">{wrong ? "Has a problem" : "Has changes"}</span>
                    </span>
                  ) : null}
                </TabsTrigger>
              )
            })}
          </TabsList>
        </div>
        {pages.map((page) => (
          <TabsContent key={page} value={page}>
            <FieldGroup className={cn(ADMIN_CARD, "max-w-3xl gap-6 p-4 md:p-6")}>
              {fields
                .filter((field) => COPY_KEYS[field.key].page === page)
                .map((field) => (
                  <CopyField key={field.key} field={field} value={values[field.key]} problem={problems[field.key]} disabled={field.publishing || pending} onChange={(text) => change(field.key, text)} />
                ))}
            </FieldGroup>
          </TabsContent>
        ))}
      </Tabs>
      <SaveBar
        status={
          edited.length ? (
            `${edited.length === 1 ? "1 change" : `${edited.length} changes`} not saved`
          ) : drafts ? (
            <>
              {drafts === 1 ? "1 saved change" : `${drafts} saved changes`} not live yet.{" "}
              <Link href="/admin/content/publish" className="underline underline-offset-4">
                See what&apos;s waiting
              </Link>
            </>
          ) : (
            "Everything here is live"
          )
        }
      >
        <Button type="button" variant="outline" disabled={pending || edited.length === 0 || hasProblem} onClick={() => save(false)}>
          Save
        </Button>
        <Button type="button" disabled={pending || hasProblem || !canPublish || (edited.length === 0 && drafts === 0)} onClick={() => save(true)}>
          {pending ? <Spinner data-icon="inline-start" /> : null}
          {edited.length ? "Save and publish" : "Publish"}
        </Button>
      </SaveBar>
    </>
  )
}

function CopyField({ field, value, problem, disabled, onChange }: { field: CopyFieldState; value: string; problem?: string; disabled: boolean; onChange: (text: string) => void }) {
  const definition = COPY_KEYS[field.key]
  const id = `copy-${field.key}`
  const text = normalizeCopyText(value)
  const original = text === definition.default
  const control = {
    id,
    value,
    disabled,
    "aria-invalid": problem ? true : undefined,
    "aria-describedby": `${id}-help`,
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(event.target.value),
  }
  return (
    <Field data-invalid={problem ? true : undefined}>
      <div className="flex flex-wrap items-center gap-2">
        <FieldLabel htmlFor={id}>{definition.label}</FieldLabel>
        {field.publishing ? <Badge variant="outline">Publishing</Badge> : field.draft !== null ? <Badge variant="outline">Saved, not live</Badge> : null}
      </div>
      {definition.multiline ? <Textarea rows={3} {...control} /> : <Input {...control} />}
      <div id={`${id}-help`} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        {problem ? (
          <FieldError className="text-xs">{problem}</FieldError>
        ) : (
          <FieldDescription className="text-xs tabular-nums">
            {text.length} of {definition.max} characters
          </FieldDescription>
        )}
        {original ? null : (
          <Button type="button" variant="link" size="xs" className="h-auto p-0" disabled={disabled} onClick={() => onChange(definition.default)}>
            Use the original words
          </Button>
        )}
      </div>
      {original ? null : <FieldDescription className="text-xs">Original: {definition.default}</FieldDescription>}
    </Field>
  )
}
