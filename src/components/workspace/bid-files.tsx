"use client"
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type MouseEvent } from "react"
import { toast } from "sonner"
import { IconDots, IconDownload, IconForms, IconPencil, IconPlus, IconRefresh, IconTrash, IconX } from "@tabler/icons-react"
import { ConfirmDialog } from "@/components/account/settings/confirm-dialog"
import { SectionEmpty } from "@/components/empty-state"
import { LoadFailure } from "@/components/load-failure"
import { DocumentPreview, type PreviewFile, type PreviewMode } from "@/components/document-preview"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group"
import { Progress } from "@/components/ui/progress"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { focusOnOpen } from "@/lib/focus"
import { fillInHref } from "@/lib/fill-in/copies"
import { downloadLocked } from "@/lib/fill-in/download"
import { posthog } from "@/lib/posthog"
import { fetchAgain } from "@/lib/read-again"
import { getSastDateKey } from "@/lib/sast-date"
import { fileSizeText } from "@/lib/services/files"
import type { ListedDocument } from "@/lib/tenders/types"
import { addBidFile, removeBidFile, renameBidFile, requestBidFileUpload } from "@/lib/workspace/file-actions"
import { BidFileUploads, bidFileUploads, putFile } from "@/lib/workspace/file-uploads"
import { BID_FILE_ACCEPT, BID_FILE_NAME_LIMIT, bidFileKind, pastedFileName, splitFileName, type BidFile } from "@/lib/workspace/files"
import { dueLabel } from "@/lib/workspace/todo-dates"
import { cn } from "@/lib/utils"
import { BidDocuments } from "./bid-documents"
import { useBoard } from "./workspace-board"

const NO_ANSWER = { ok: false as const, message: "Your change could not be saved. Try again." }
const hasFiles = (event: DragEvent) => Boolean(event.dataTransfer?.types.includes("Files"))
const ROW = "flex min-h-13 items-center gap-2 py-1.5 pr-1.5 pl-3"

/** PDFs, photos and text show in the window. Office files stay private: they are only ever downloaded. */
function previewMode(extension: string, src: string): PreviewMode {
  if (["jpg", "png", "webp"].includes(extension)) return { kind: "image", src }
  if (["pdf", "txt", "csv"].includes(extension)) return { kind: "frame", src }
  return { kind: "unsupported" }
}

/**
 * The files kept with a bid, shared with the workspace. They are added with the
 * button, dropped anywhere on the open bid, or pasted. Uploads go on when the
 * bid is closed.
 */
export function BidFiles({
  companyId,
  bidId,
  ocid,
  closed,
  now,
  disabled,
  onLeave
}: {
  companyId: string
  bidId: string
  ocid: string
  /** The tender has closed: its forms are there to read, not to fill in. */
  closed: boolean
  now: number
  disabled: boolean
  /** Leaves the bid for a page of its own. */
  onLeave: (href: string) => void
}) {
  const { members, me } = useBoard().roster
  const [uploads] = useState(() =>
    bidFileUploads(companyId, bidId, () =>
      new BidFileUploads(
        {
          request: (file) => requestBidFileUpload(companyId, bidId, file),
          put: putFile,
          add: (id, name) => addBidFile(companyId, bidId, id, name)
        },
        // The bid was closed before the upload ended.
        (name, problem) => void (problem ? toast.error(`${name} could not be added`, { description: "Open the bid to try again." }) : toast.success(`${name} added to the bid`))
      )
    )
  )
  const sending = useSyncExternalStore(uploads.subscribe, uploads.getSnapshot, uploads.getSnapshot)
  const [files, setFiles] = useState<BidFile[] | null>(null)
  const [documents, setDocuments] = useState<ListedDocument[]>([])
  const [failed, setFailed] = useState(false)
  const [viewing, setViewing] = useState<{ id: string; open: boolean }>({ id: "", open: false })
  const [renaming, setRenaming] = useState<BidFile | null>(null)
  const [deleting, setDeleting] = useState<BidFile | null>(null)
  const [dropping, setDropping] = useState(false)
  const picker = useRef<HTMLInputElement>(null)
  const section = useRef<HTMLElement>(null)
  // A read that started before a change here would undo it on screen.
  const revision = useRef(0)
  const arrived = useRef(0)
  const change = useCallback((update: (files: BidFile[]) => BidFile[]) => {
    revision.current++
    setFiles((current) => current && update(current))
  }, [])

  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    const url = `/api/workspace/files?${new URLSearchParams({ company: companyId, bid: bidId })}`
    const load = (): Promise<void> => {
      const started = revision.current
      return fetchAgain(url, { cache: "no-store", signal })
        .then(async (response) => {
          if (!response.ok) throw new Error("Files unavailable")
          const { files: next, documents: listed } = (await response.json()) as { files: BidFile[]; documents: ListedDocument[] }
          if (signal.aborted) return
          // Something changed here while this was read, so read it again.
          if (started !== revision.current) return load()
          setFiles(next)
          setDocuments(listed)
          setFailed(false)
        })
        .catch(() => {
          if (!signal.aborted) setFailed(true)
        })
    }
    void load()
    // Pick up other members' changes when the person comes back to the tab.
    const refresh = () => { if (document.visibilityState === "visible") void load() }
    document.addEventListener("visibilitychange", refresh)
    return () => {
      controller.abort()
      document.removeEventListener("visibilitychange", refresh)
    }
  }, [companyId, bidId, attempt])
  useEffect(
    () =>
      uploads.watch({
        added: (file) => {
          posthog.capture("bid_file_added", { kind: file.extension })
          change((current) => [file, ...current.filter((entry) => entry.id !== file.id)])
          // One toast that counts up, however many files were picked.
          const added = ++arrived.current
          toast.success(added === 1 ? `${file.name} added to the bid` : `${added} files added to the bid`, { id: `bid-files-${bidId}`, onAutoClose: () => { arrived.current = 0 }, onDismiss: () => { arrived.current = 0 } })
        }
      }),
    [uploads, change, bidId]
  )

  const ready = files !== null
  // Another window on top of the bid takes drops and pastes away from it.
  const listening = ready && !disabled && !viewing.open && !renaming && !deleting
  const add = useCallback(
    (picked: File[], pasted = false) => {
      if (!picked.length) return
      uploads.add(picked.map((file) => ({ file, name: pasted ? pastedFileName(file.name) : file.name })))
      section.current?.scrollIntoView({ block: "nearest" })
    },
    [uploads]
  )
  useEffect(() => {
    if (!listening) return
    let depth = 0
    const over = (event: DragEvent) => { if (hasFiles(event)) event.preventDefault() }
    const enter = (event: DragEvent) => {
      if (!hasFiles(event) || depth++) return
      setDropping(true)
      section.current?.scrollIntoView({ block: "nearest" })
    }
    const leave = (event: DragEvent) => {
      if (hasFiles(event) && depth && !--depth) setDropping(false)
    }
    const drop = (event: DragEvent) => {
      if (!hasFiles(event)) return
      event.preventDefault()
      depth = 0
      setDropping(false)
      add(Array.from(event.dataTransfer!.files))
    }
    const paste = (event: ClipboardEvent) => {
      const copied = Array.from(event.clipboardData?.files ?? [])
      // Excel and Word also copy a picture of the text. The text is what was meant.
      if (!copied.length || event.clipboardData?.getData("text/plain")) return
      event.preventDefault()
      add(copied, true)
    }
    window.addEventListener("dragover", over)
    window.addEventListener("dragenter", enter)
    window.addEventListener("dragleave", leave)
    window.addEventListener("drop", drop)
    window.addEventListener("paste", paste)
    return () => {
      window.removeEventListener("dragover", over)
      window.removeEventListener("dragenter", enter)
      window.removeEventListener("dragleave", leave)
      window.removeEventListener("drop", drop)
      window.removeEventListener("paste", paste)
      setDropping(false)
    }
  }, [listening, add])

  const href = (file: BidFile, view = false) => `/api/workspace/files/${file.id}?company=${companyId}${view ? "&as=view" : ""}`
  // A filled-in form leaves here as a finished PDF, with nothing left to move or clear.
  const locked = (file: BidFile) =>
    file.filled_from
      ? {
          onClick: (event: MouseEvent) => {
            event.preventDefault()
            void downloadLocked(href(file, true), file.name)
          }
        }
      : {}
  const about = (file: BidFile) => {
    const day = getSastDateKey(file.created_at)
    const who = file.created_by && file.created_by === me ? "You" : members?.find((member) => member.id === file.created_by)?.name
    return [bidFileKind(file.extension), fileSizeText(file.size_bytes), who, day && dueLabel(day, now)].filter(Boolean).join(" · ")
  }
  const previews = (files ?? []).map((file): PreviewFile => ({
    id: file.id,
    title: file.name,
    meta: about(file),
    mode: previewMode(file.extension, href(file, true)),
    download: { href: href(file), rel: "noreferrer", ...locked(file) },
    tabHref: href(file, true),
    action:
      file.filled_from && !closed ? (
        <Button type="button" size="sm" onClick={() => onLeave(fillInHref({ bidId, fileId: file.id }))}>
          <IconForms data-icon="inline-start" />
          Keep filling in
        </Button>
      ) : undefined
  }))

  return (
    <>
    <BidDocuments documents={ready || failed ? documents : null} files={files ?? []} bidId={bidId} ocid={ocid} closed={closed} disabled={disabled} onLeave={onLeave} />
    <section
      ref={section}
      className={cn("scroll-my-4 space-y-3 border-t pt-5", dropping && "rounded-b-lg bg-primary/5 ring-8 ring-primary/5")}
      aria-labelledby="bid-files-heading"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 id="bid-files-heading" className="text-sm font-medium">Files</h3>
        <Button size="sm" disabled={disabled || !ready} onClick={() => picker.current?.click()}>
          <IconPlus data-icon="inline-start" />
          Add files
        </Button>
        <input
          ref={picker}
          type="file"
          multiple
          accept={BID_FILE_ACCEPT}
          tabIndex={-1}
          aria-hidden="true"
          className="hidden"
          onChange={(event) => {
            add(Array.from(event.target.files ?? []))
            event.target.value = ""
          }}
        />
      </div>
      {!ready && failed ? (
        <LoadFailure
          onRetry={() => {
            setFailed(false)
            setAttempt((value) => value + 1)
          }}
        >
          Files could not be loaded.
        </LoadFailure>
      ) : !ready ? (
        <Skeleton className="h-(--control) w-full" />
      ) : files.length || sending.length ? (
        <ul className="divide-y rounded-lg border bg-popover">
          {sending.map((upload) => (
            <li key={upload.id} className={ROW}>
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="truncate text-sm leading-5">{upload.name}</p>
                {upload.problem ? (
                  <p role="alert" className="text-xs text-destructive">{upload.problem}</p>
                ) : (
                  <Progress value={Math.round(upload.progress * 100)} aria-label={`Uploading ${upload.name}`} />
                )}
              </div>
              {uploads.canRetry(upload.id) ? (
                <Button size="icon-sm" variant="ghost" className="text-muted-foreground" aria-label={`Try ${upload.name} again`} onClick={() => uploads.retry(upload.id)}>
                  <IconRefresh />
                </Button>
              ) : null}
              <Button size="icon-sm" variant="ghost" className="text-muted-foreground" aria-label={upload.problem ? `Dismiss ${upload.name}` : `Stop uploading ${upload.name}`} onClick={() => uploads.dismiss(upload.id)}>
                <IconX />
              </Button>
            </li>
          ))}
          {files.map((file) => (
            <li key={file.id} className={ROW}>
              <div className="min-w-0 flex-1">
                <button
                  type="button"
                  title={file.name}
                  aria-label={`Open ${file.name}`}
                  className="block max-w-full truncate rounded-sm text-left text-sm leading-5 font-medium text-primary underline-offset-2 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                  onClick={() => setViewing({ id: file.id, open: true })}
                >
                  {file.name}
                </button>
                <p className="truncate text-xs leading-4 text-muted-foreground">{about(file)}</p>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="icon-sm" variant="ghost" className="shrink-0 text-muted-foreground" aria-label={`More for ${file.name}`}>
                    <IconDots />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {file.filled_from && !closed ? (
                    <DropdownMenuItem disabled={disabled} onSelect={() => onLeave(fillInHref({ bidId, fileId: file.id }))}>
                      <IconForms />
                      Keep filling in
                    </DropdownMenuItem>
                  ) : null}
                  <DropdownMenuItem asChild>
                    <a href={href(file)} rel="noreferrer" {...locked(file)}>
                      <IconDownload />
                      Download
                    </a>
                  </DropdownMenuItem>
                  <DropdownMenuItem disabled={disabled} onSelect={() => setRenaming(file)}>
                    <IconPencil />
                    Rename
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" disabled={disabled} onSelect={() => setDeleting(file)}>
                    <IconTrash />
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </li>
          ))}
        </ul>
      ) : (
        <SectionEmpty>
          No files yet. Keep signed forms, the submitted pack and proof of submission here for your team.
          <span className="hidden pointer-fine:inline"> You can also drop or paste them.</span>
        </SectionEmpty>
      )}
      <DocumentPreview
        files={previews}
        label="Files on this bid"
        open={viewing.open}
        onOpenChange={(open) => setViewing((current) => ({ ...current, open }))}
        selectedId={viewing.id}
        onSelect={(id) => setViewing({ id, open: true })}
      />
      {renaming ? (
        <RenameDialog
          key={renaming.id}
          file={renaming}
          companyId={companyId}
          onClose={() => setRenaming(null)}
          onRenamed={(file) => {
            change((current) => current.map((entry) => (entry.id === file.id ? file : entry)))
            setRenaming(null)
            toast.success("File renamed")
          }}
        />
      ) : null}
      {deleting ? (
        <DeleteDialog
          key={deleting.id}
          file={deleting}
          companyId={companyId}
          onClose={() => setDeleting(null)}
          onDeleted={() => {
            change((current) => current.filter((entry) => entry.id !== deleting.id))
            setDeleting(null)
            toast.success("File deleted")
          }}
        />
      ) : null}
    </section>
    </>
  )
}

function RenameDialog({ file, companyId, onClose, onRenamed }: { file: BidFile; companyId: string; onClose: () => void; onRenamed: (file: BidFile) => void }) {
  const [base, ending] = splitFileName(file.name)
  const [name, setName] = useState(base)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")
  async function save(event: FormEvent) {
    event.preventDefault()
    if (pending) return
    if (!name.trim()) return setError("Enter a name.")
    if (name.trim() === base) return onClose()
    setPending(true)
    const result = await renameBidFile(companyId, file.id, name.trim() + ending).catch(() => NO_ANSWER)
    setPending(false)
    if (result.ok) onRenamed(result.file)
    else setError(result.message)
  }
  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent>
        <form noValidate onSubmit={save} className="contents">
          <DialogHeader>
            <DialogTitle>Rename file</DialogTitle>
            <DialogDescription className="sr-only">Changes the name for everyone in this workspace.</DialogDescription>
          </DialogHeader>
          <Field data-invalid={Boolean(error)}>
            <FieldLabel htmlFor="bid-file-name">Name</FieldLabel>
            <InputGroup>
              <InputGroupInput
                id="bid-file-name"
                ref={focusOnOpen}
                value={name}
                maxLength={BID_FILE_NAME_LIMIT - ending.length}
                enterKeyHint="done"
                autoComplete="off"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "bid-file-name-error" : undefined}
                onFocus={(event) => event.target.select()}
                onChange={(event) => {
                  setName(event.target.value)
                  setError("")
                }}
              />
              <InputGroupAddon align="inline-end">
                <InputGroupText>{ending}</InputGroupText>
              </InputGroupAddon>
            </InputGroup>
            {error ? <FieldError id="bid-file-name-error">{error}</FieldError> : null}
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? <Spinner /> : null}
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function DeleteDialog({ file, companyId, onClose, onDeleted }: { file: BidFile; companyId: string; onClose: () => void; onDeleted: () => void }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")
  return (
    <ConfirmDialog
      open
      title={`Delete ${file.name}?`}
      description="It is deleted for everyone in this workspace. This cannot be undone."
      confirm="Delete file"
      pending={pending}
      error={error}
      onCancel={onClose}
      onConfirm={async () => {
        setPending(true)
        setError("")
        const result = await removeBidFile(companyId, file.id).catch(() => ({ ok: false as const, message: "The file could not be deleted. Try again." }))
        setPending(false)
        if (result.ok) onDeleted()
        else setError(result.message)
      }}
    />
  )
}
