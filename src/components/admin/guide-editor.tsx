"use client"

import { IconArrowDown, IconArrowUp, IconPlus, IconTrash } from "@tabler/icons-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { discardGuideDraft, saveGuide, unpublishGuide } from "@/lib/content/guide-actions"
import type { GuideForm } from "@/lib/content/guide-form"
import { GUIDE_LIMITS } from "@/lib/content/guide-schema"
import { uploadGuideImage } from "@/lib/content/image-actions"
import { shrinkToWebp } from "@/lib/content/image-resize"
import { publishContent } from "@/lib/content/publish-actions"
import { cn } from "@/lib/utils"
import { ADMIN_CARD } from "./parts"
import { SaveBar, useWarnUnsaved } from "./save-bar"

type Option = { slug: string; title: string }

/** A new guide's address follows its title until someone types their own. */
const addressOf = (title: string) =>
  title
    .normalize("NFD")
    .toLowerCase()
    .replace(/[\u0300-\u036f'’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "")

export type GuideEditorProps = {
  originalSlug: string | null
  initial: GuideForm
  isLive: boolean
  hasDraft: boolean
  publishing: boolean
  canPublish: boolean
  guides: Option[]
  services: Option[]
  /** Unpublished uploads by address, as data URLs, so the editor can show them. */
  imagePreviews: Record<string, string>
}

const field = "text-base md:text-sm"
const BLOCK = cn(ADMIN_CARD, "p-4 md:p-6")
const LEGEND = "mb-3 text-sm font-semibold"

export function GuideEditor(props: GuideEditorProps) {
  const router = useRouter()
  const [form, setForm] = useState<GuideForm>(props.initial)
  const [problems, setProblems] = useState<Record<string, string>>({})
  const [pending, startTransition] = useTransition()
  const [previews, setPreviews] = useState<Record<string, string>>(props.imagePreviews)
  const locked = props.publishing || pending
  const dirty = JSON.stringify(form) !== JSON.stringify(props.initial)

  useWarnUnsaved(dirty)

  const update = (patch: Partial<GuideForm>) => setForm((current) => ({ ...current, ...patch }))
  const updateSection = (index: number, patch: Partial<GuideForm["sections"][number]>) =>
    update({ sections: form.sections.map((section, at) => (at === index ? { ...section, ...patch } : section)) })

  const run = (work: () => Promise<boolean>) => {
    startTransition(async () => {
      try {
        if (await work()) router.refresh()
      } catch {
        toast.error("That didn't go through. Check your connection and try again.")
      }
    })
  }

  const save = (andPublish: boolean) =>
    run(async () => {
      setProblems({})
      let slug = props.originalSlug
      if (dirty || !props.originalSlug) {
        const result = await saveGuide({ originalSlug: props.originalSlug, form })
        if (!result.ok) {
          toast.error(result.message)
          if ("problems" in result && result.problems) setProblems(result.problems)
          return false
        }
        slug = result.slug
      }
      if (andPublish) {
        const published = await publishContent({})
        if (!published.ok) {
          toast.error(published.message)
          return true
        }
        toast.success("Publishing. It's live in about 6 to 8 minutes.")
      } else {
        toast.success("Saved. It goes live when you publish.")
      }
      if (slug && slug !== props.originalSlug) {
        router.replace(`/admin/content/guides/${slug}`)
        return false
      }
      return true
    })

  const problem = (path: string) => problems[path] ?? null
  const help = (path: string, text?: string) => {
    const issue = problem(path)
    return issue ? <p className="text-xs text-destructive">{issue}</p> : text ? <p className="text-xs text-muted-foreground">{text}</p> : null
  }

  return (
    <form
      className="flex flex-1 flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        save(false)
      }}
    >
      <div className="flex w-full max-w-3xl flex-col gap-8">
      <fieldset disabled={locked} className={cn(BLOCK, "flex min-w-0 flex-col gap-5")}>
        <TextField id="guide-title" label="Title" value={form.title} max={GUIDE_LIMITS.title} onChange={(title) => update(!props.originalSlug && form.slug === addressOf(form.title) ? { title, slug: addressOf(title) } : { title })} help={help("title")} />
        <div className="flex flex-col gap-2">
          <Label htmlFor="guide-slug">Address</Label>
          <div className="flex items-center gap-1 text-sm text-muted-foreground">
            <span className="shrink-0">/guides/</span>
            <Input id="guide-slug" className={field} value={form.slug} disabled={props.isLive || locked} onChange={(event) => update({ slug: event.target.value })} />
          </div>
          {help("slug", props.isLive ? "This guide is live, so its address stays the same." : "Lowercase words joined by hyphens. It locks once the guide is live.")}
        </div>
        <TextField id="guide-description" label="Description" multiline value={form.description} max={GUIDE_LIMITS.description} onChange={(description) => update({ description })} help={help("description", "Shown in search results and on the guides list.")} />
        <TextField id="guide-answer" label="Short answer (optional)" multiline value={form.answer} max={GUIDE_LIMITS.answer} onChange={(answer) => update({ answer })} help={help("answer", "Two or three sentences shown under the title instead of the description.")} />
      </fieldset>

      <fieldset disabled={locked} className="flex min-w-0 flex-col gap-4">
        <legend className={LEGEND}>Sections</legend>
        {help("sections")}
        {form.sections.map((section, index) => (
          <div key={index} className={cn(BLOCK, "flex flex-col gap-4")}>
            <div className="flex items-end gap-2">
              <div className="flex flex-1 flex-col gap-2">
                <Label htmlFor={`section-${index}-title`}>Section {index + 1} heading</Label>
                <Input id={`section-${index}-title`} className={field} value={section.title} onChange={(event) => updateSection(index, { title: event.target.value })} />
              </div>
              <MoveButtons
                index={index}
                count={form.sections.length}
                label={`section ${index + 1}`}
                onMove={(sections) => update({ sections })}
                items={form.sections}
              />
            </div>
            {help(`sections.${index}.title`)}
            {help(`sections.${index}`)}
            <SectionImage
              id={`section-${index}-image`}
              image={section.image}
              guideSlug={props.originalSlug ?? form.slug.trim().toLowerCase()}
              previews={previews}
              onPreview={(src, url) => setPreviews((current) => ({ ...current, [src]: url }))}
              onChange={(image) => updateSection(index, { image })}
            />
            {help(`sections.${index}.image`)}
            {help(`sections.${index}.image.alt`)}
            <ListEditor
              label="Paragraph"
              idPrefix={`section-${index}-paragraph`}
              items={section.paragraphs}
              multiline
              problem={(at) => problem(`sections.${index}.paragraphs.${at}`)}
              onChange={(paragraphs) => updateSection(index, { paragraphs })}
            />
            <ListEditor
              label="Step"
              idPrefix={`section-${index}-step`}
              items={section.steps}
              problem={(at) => problem(`sections.${index}.steps.${at}`)}
              onChange={(steps) => updateSection(index, { steps })}
            />
          </div>
        ))}
        <div>
          <Button type="button" variant="outline" onClick={() => update({ sections: [...form.sections, { title: "", image: null, paragraphs: [""], steps: [] }] })}>
            <IconPlus data-icon="inline-start" />
            Add section
          </Button>
        </div>
      </fieldset>

      <fieldset disabled={locked} className="flex min-w-0 flex-col gap-4">
        <legend className={LEGEND}>Official sources</legend>
        {form.sources.map((source, index) => (
          <div key={index} className={cn(BLOCK, "flex flex-col gap-2")}>
            <div className="flex items-end gap-2">
              <div className="flex flex-1 flex-col gap-2">
                <Label htmlFor={`source-${index}-title`}>Source name</Label>
                <Input id={`source-${index}-title`} className={field} value={source.title} onChange={(event) => update({ sources: form.sources.map((item, at) => (at === index ? { ...item, title: event.target.value } : item)) })} />
              </div>
              <MoveButtons index={index} count={form.sources.length} label={`source ${index + 1}`} items={form.sources} onMove={(sources) => update({ sources })} />
            </div>
            {help(`sources.${index}.title`)}
            <Label htmlFor={`source-${index}-url`}>Link</Label>
            <Input id={`source-${index}-url`} type="url" inputMode="url" className={field} placeholder="https://" value={source.url} onChange={(event) => update({ sources: form.sources.map((item, at) => (at === index ? { ...item, url: event.target.value } : item)) })} />
            {help(`sources.${index}.url`)}
          </div>
        ))}
        <div>
          <Button type="button" variant="outline" onClick={() => update({ sources: [...form.sources, { title: "", url: "" }] })}>
            <IconPlus data-icon="inline-start" />
            Add source
          </Button>
        </div>
        <div className="flex flex-col gap-2 sm:max-w-xs">
          <Label htmlFor="guide-checked">Checked against sources on</Label>
          <Input id="guide-checked" type="date" className={field} value={form.checked} onChange={(event) => update({ checked: event.target.value })} />
          {help("checked")}
        </div>
      </fieldset>

      <fieldset disabled={locked} className="min-w-0">
        <legend className={LEGEND}>Related</legend>
        <div className={cn(BLOCK, "flex flex-col gap-4")}>
        <div className="flex flex-col gap-3">
          {props.guides
            .filter((guide) => guide.slug !== (props.originalSlug ?? form.slug))
            .map((guide) => {
              const id = `related-${guide.slug}`
              const checked = form.related.includes(guide.slug)
              return (
                <div key={guide.slug} className="flex items-start gap-2">
                  <Checkbox
                    id={id}
                    checked={checked}
                    onCheckedChange={(value) => update({ related: value ? [...form.related, guide.slug] : form.related.filter((slug) => slug !== guide.slug) })}
                  />
                  <Label htmlFor={id} className="font-normal leading-snug">
                    {guide.title}
                  </Label>
                </div>
              )
            })}
        </div>
        {help("related", "Shown under the guide as related guides.")}
        <div className="flex flex-col gap-2 sm:max-w-md">
          <Label htmlFor="guide-service">Matching service (optional)</Label>
          <NativeSelect id="guide-service" className={field} value={form.serviceSlug} onChange={(event) => update({ serviceSlug: event.target.value })}>
            <NativeSelectOption value="">None</NativeSelectOption>
            {props.services.map((service) => (
              <NativeSelectOption key={service.slug} value={service.slug}>
                {service.title}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          {help("serviceSlug")}
        </div>
        </div>
      </fieldset>

      {props.originalSlug && !props.publishing ? (
        <div className="flex flex-wrap gap-2">
          {props.hasDraft ? (
            <ConfirmButton
              label={props.isLive ? "Discard saved changes" : "Delete this draft"}
              title={props.isLive ? "Discard the saved changes?" : "Delete this draft guide?"}
              description={props.isLive ? "The live guide stays as it is." : "It has never been published, so nothing on the site changes."}
              disabled={pending}
              onConfirm={() =>
                run(async () => {
                  const result = await discardGuideDraft({ slug: props.originalSlug! })
                  if (!result.ok) {
                    toast.error(result.message)
                    return false
                  }
                  if (!props.isLive) {
                    router.replace("/admin/content/guides")
                    return false
                  }
                  setForm(props.initial)
                  return true
                })
              }
            />
          ) : null}
          {props.isLive ? (
            <ConfirmButton
              label="Take off the site"
              title="Take this guide off the site?"
              description="With the next publish its page returns 404 and it drops out of the sitemap and the guides list. Links to it from other sites will break."
              destructive
              disabled={pending}
              onConfirm={() =>
                run(async () => {
                  const result = await unpublishGuide({ slug: props.originalSlug! })
                  if (!result.ok) {
                    toast.error(result.message)
                    return false
                  }
                  toast.success("It comes off the site with the next publish.")
                  return true
                })
              }
            />
          ) : null}
        </div>
      ) : null}
      </div>

      <SaveBar
        status={
          props.publishing
            ? "This guide is being published. You can change it again once it's live."
            : dirty
              ? props.originalSlug
                ? "Changes not saved. Save first to preview them."
                : "Not saved yet"
              : props.hasDraft
                ? "Saved, not live yet"
                : props.isLive
                  ? "This guide is live"
                  : "Nothing to save yet"
        }
      >
        {props.originalSlug && (props.hasDraft || !props.isLive) ? (
          <Button asChild variant="ghost">
            <Link href={`/admin/content/guides/${props.originalSlug}/preview`}>Preview</Link>
          </Button>
        ) : null}
        <Button type="submit" variant="outline" disabled={locked || !dirty}>
          Save
        </Button>
        <Button type="button" disabled={locked || !props.canPublish || (!dirty && !props.hasDraft)} onClick={() => save(true)}>
          {pending ? <Spinner data-icon="inline-start" /> : null}
          {dirty ? "Save and publish" : "Publish"}
        </Button>
      </SaveBar>
    </form>
  )
}

function TextField(props: { id: string; label: string; value: string; max: number; multiline?: boolean; onChange: (value: string) => void; help: React.ReactNode }) {
  const length = props.value.trim().length
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor={props.id}>{props.label}</Label>
        <span className={length > props.max ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
          {length} of {props.max}
        </span>
      </div>
      {props.multiline ? (
        <Textarea id={props.id} rows={3} className={field} value={props.value} onChange={(event) => props.onChange(event.target.value)} />
      ) : (
        <Input id={props.id} className={field} value={props.value} onChange={(event) => props.onChange(event.target.value)} />
      )}
      {props.help}
    </div>
  )
}

function ListEditor(props: { label: string; idPrefix: string; items: string[]; multiline?: boolean; problem: (index: number) => string | null; onChange: (items: string[]) => void }) {
  return (
    <div className="flex flex-col gap-3">
      {props.items.map((item, index) => {
        const id = `${props.idPrefix}-${index}`
        const control = { id, className: field, value: item, onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => props.onChange(props.items.map((value, at) => (at === index ? event.target.value : value))) }
        return (
          <div key={index} className="flex flex-col gap-2">
            <div className="flex items-end gap-2">
              <div className="flex flex-1 flex-col gap-2">
                <Label htmlFor={id}>
                  {props.label} {index + 1}
                </Label>
                {props.multiline ? <Textarea rows={4} {...control} /> : <Input {...control} />}
              </div>
              <MoveButtons index={index} count={props.items.length} label={`${props.label.toLowerCase()} ${index + 1}`} items={props.items} onMove={props.onChange} />
            </div>
            {props.problem(index) ? <p className="text-xs text-destructive">{props.problem(index)}</p> : null}
          </div>
        )
      })}
      <div>
        <Button type="button" variant="outline" onClick={() => props.onChange([...props.items, ""])}>
          <IconPlus data-icon="inline-start" />
          Add {props.label.toLowerCase()}
        </Button>
      </div>
    </div>
  )
}

function MoveButtons<T>(props: { index: number; count: number; label: string; items: T[]; onMove: (items: T[]) => void }) {
  const move = (to: number) => {
    const next = [...props.items]
    const [item] = next.splice(props.index, 1)
    next.splice(to, 0, item)
    props.onMove(next)
  }
  return (
    <div className="flex shrink-0 gap-1">
      <Button type="button" variant="ghost" size="icon" aria-label={`Move ${props.label} up`} disabled={props.index === 0} onClick={() => move(props.index - 1)}>
        <IconArrowUp />
      </Button>
      <Button type="button" variant="ghost" size="icon" aria-label={`Move ${props.label} down`} disabled={props.index === props.count - 1} onClick={() => move(props.index + 1)}>
        <IconArrowDown />
      </Button>
      <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${props.label}`} onClick={() => props.onMove(props.items.filter((_, at) => at !== props.index))}>
        <IconTrash />
      </Button>
    </div>
  )
}

function ConfirmButton(props: { label: string; title: string; description: string; destructive?: boolean; disabled: boolean; onConfirm: () => void }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant={props.destructive ? "destructive" : "outline"} className="self-start" disabled={props.disabled}>
          {props.label}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{props.title}</DialogTitle>
          <DialogDescription>{props.description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline">
              Cancel
            </Button>
          </DialogClose>
          <DialogClose asChild>
            <Button type="button" variant={props.destructive ? "destructive" : "default"} onClick={props.onConfirm}>
              {props.label}
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

type SectionImageValue = GuideForm["sections"][number]["image"]

function SectionImage(props: {
  id: string
  image: SectionImageValue
  guideSlug: string
  previews: Record<string, string>
  onPreview: (src: string, url: string) => void
  onChange: (image: SectionImageValue) => void
}) {
  const [file, setFile] = useState<File | null>(null)
  const [alt, setAlt] = useState("")
  const [problem, setProblem] = useState("")
  const [uploading, setUploading] = useState(false)

  if (props.image) {
    const image = props.image
    return (
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${props.id}-alt`}>Image</Label>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={props.previews[image.src] ?? image.src} alt="" width={image.width} height={image.height} className="h-auto max-h-48 w-auto max-w-full self-start rounded-md border" />
        <Input id={`${props.id}-alt`} className={field} value={image.alt} onChange={(event) => props.onChange({ ...image, alt: event.target.value })} aria-describedby={`${props.id}-alt-help`} />
        <p id={`${props.id}-alt-help`} className="text-xs text-muted-foreground">
          Describe what the image shows for people who can&apos;t see it.
        </p>
        <Button type="button" variant="outline" className="self-start" onClick={() => props.onChange(null)}>
          Remove image
        </Button>
      </div>
    )
  }

  const upload = async () => {
    setProblem("")
    if (!file) return setProblem("Choose an image first.")
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(props.guideSlug)) return setProblem("Set the guide's address first.")
    setUploading(true)
    try {
      const shrunk = await shrinkToWebp(file)
      if ("problem" in shrunk) return setProblem(shrunk.problem)
      const result = await uploadGuideImage({
        guideSlug: props.guideSlug,
        fileName: file.name,
        alt,
        width: shrunk.width,
        height: shrunk.height,
        file: new File([shrunk.blob], "image.webp", { type: "image/webp" }),
      })
      if (!result.ok) return setProblem(result.message)
      props.onPreview(result.image.src, URL.createObjectURL(shrunk.blob))
      props.onChange({ src: result.image.src, alt: result.image.alt, width: result.image.width, height: result.image.height })
      setFile(null)
      setAlt("")
    } finally {
      setUploading(false)
    }
  }

  return (
    <details className="rounded-md border border-dashed p-3">
      <summary className="cursor-pointer text-sm text-muted-foreground">Add an image (optional)</summary>
      <div className="mt-3 flex flex-col gap-2">
        <Label htmlFor={`${props.id}-file`}>Image file</Label>
        <Input id={`${props.id}-file`} type="file" accept="image/*" className={field} onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
        <Label htmlFor={`${props.id}-new-alt`}>Description</Label>
        <Input id={`${props.id}-new-alt`} className={field} value={alt} onChange={(event) => setAlt(event.target.value)} placeholder="What the image shows" />
        <p className="text-xs text-muted-foreground">It is shrunk to 1,600 pixels wide in your browser. Everything published stays in the public repository&apos;s history, so only upload images meant to be public.</p>
        <Button type="button" className="self-start" disabled={uploading || !file || !alt.trim()} onClick={upload}>
          {uploading ? "Uploading…" : "Upload image"}
        </Button>
        {problem ? (
          <p role="alert" className="text-xs text-destructive">
            {problem}
          </p>
        ) : null}
      </div>
    </details>
  )
}
