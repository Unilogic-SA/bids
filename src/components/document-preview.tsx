"use client"

import { useEffect, useState, type ComponentProps, type ReactNode } from "react"
import {
  IconDownload,
  IconExternalLink,
  IconFileOff,
  IconZoomIn,
  IconZoomOut,
} from "@tabler/icons-react"

import { OptionSelect } from "@/components/option-select"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Field, FieldLabel } from "@/components/ui/field"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"

export type PreviewMode =
  | {
      kind: "frame"
      src: string
    }
  | {
      kind: "image"
      src: string
    }
  | {
      kind: "unsupported"
    }

/** One file in the preview window. */
export type PreviewFile = {
  id: string
  title: string
  /** One quiet line under the title: its kind, size and date. */
  meta: string
  mode: PreviewMode
  /** The Download link. */
  download: ComponentProps<"a"> & { [data: `data-${string}`]: string }
  /** Also offers the file in its own tab. Phones show only a PDF's first page in the window. */
  tabHref?: string
  /** The one main thing to do with the file, such as Fill in. Download steps back for it. */
  action?: ReactNode
}

/**
 * The window that shows a file: a tender's documents, and the files on a bid.
 * With several files the others are one click away.
 */
export function DocumentPreview({
  files,
  label,
  open,
  onOpenChange,
  selectedId,
  onSelect,
}: {
  files: PreviewFile[]
  /** Names the list of files, for screen readers. */
  label: string
  open: boolean
  onOpenChange: (open: boolean) => void
  selectedId: string
  onSelect: (id: string) => void
}) {
  const selected = files.find((file) => file.id === selectedId) || files[0]
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {selected ? (
        <PreviewWindow files={files} label={label} selected={selected} onSelect={onSelect} />
      ) : null}
    </Dialog>
  )
}

function PreviewWindow({
  files,
  label,
  selected,
  onSelect,
}: {
  files: PreviewFile[]
  label: string
  selected: PreviewFile
  onSelect: (id: string) => void
}) {
  const [imageZoom, setImageZoom] = useState(100)
  function select(id: string) {
    onSelect(id)
    setImageZoom(100)
  }

  return (
    <DialogContent phoneSheet={false} className="bottom-2 left-2 right-2 top-2 flex h-auto w-auto max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden p-0 data-[state=closed]:zoom-out-100 data-[state=open]:zoom-in-100 sm:bottom-auto sm:left-1/2 sm:right-auto sm:top-1/2 sm:h-[min(48rem,calc(100dvh-2rem))] sm:w-full sm:max-w-[min(72rem,calc(100vw-2rem))] sm:-translate-x-1/2 sm:-translate-y-1/2">
      <DialogHeader className="border-b px-4 py-3 pr-12">
        <DialogTitle className="truncate leading-snug">{selected.title}</DialogTitle>
        <DialogDescription className="truncate text-xs">
          {selected.meta}
        </DialogDescription>
      </DialogHeader>

      {/* With one document there is nothing to pick, so the picker and list stay out of the way. */}
      {files.length > 1 ? (
        <MobileFileSelector files={files} selectedId={selected.id} onSelect={select} />
      ) : null}

      <div className={cn("grid min-h-0 flex-1", files.length > 1 && "lg:grid-cols-[18rem_minmax(0,1fr)]")}>
        <aside className={cn("hidden min-h-0 overflow-hidden border-r", files.length > 1 && "lg:block")}>
          <div
            aria-label={label}
            className="flex h-full min-h-0 flex-col overflow-y-auto overscroll-contain"
            role="list"
          >
            {files.map((file) => {
              const isSelected = file.id === selected.id

              return (
                <Button
                  aria-current={isSelected ? "true" : undefined}
                  className={cn(
                    "h-auto max-md:h-auto w-full min-w-0 cursor-pointer flex-col items-start gap-1 rounded-none px-4 py-3 text-left text-sm whitespace-normal",
                    isSelected && "bg-muted"
                  )}
                  key={file.id}
                  onClick={() => select(file.id)}
                  type="button"
                  variant="ghost"
                >
                  <span className="line-clamp-2 break-words font-medium leading-5 text-primary">
                    {file.title}
                  </span>
                  <span className="truncate text-xs leading-5 text-muted-foreground">
                    {file.meta}
                  </span>
                </Button>
              )
            })}
          </div>
        </aside>

        <section className="flex min-h-0 flex-col">
          <div className="flex items-center justify-between gap-2 border-b px-4 py-2">
            <p className="min-w-0 truncate text-xs text-muted-foreground">
              {getPreviewLabel(selected.mode)}
            </p>
            <div className="flex shrink-0 items-center gap-2">
              {selected.mode.kind === "image" ? (
                <ImageZoomControls
                  imageZoom={imageZoom}
                  setImageZoom={setImageZoom}
                />
              ) : null}
              {selected.tabHref && selected.mode.kind !== "unsupported" ? (
                <Button asChild size="sm" variant="outline">
                  <a href={selected.tabHref} rel="noreferrer" target="_blank">
                    <IconExternalLink data-icon="inline-start" />
                    <span className="max-sm:sr-only">New tab</span>
                  </a>
                </Button>
              ) : null}
              <Button asChild size="sm" variant={selected.action ? "outline" : "default"}>
                <a {...selected.download}>
                  <IconDownload data-icon="inline-start" />
                  <span className={selected.action ? "max-sm:sr-only" : undefined}>Download</span>
                </a>
              </Button>
              {selected.action}
            </div>
          </div>

          <PreviewBody
            key={selected.id}
            imageZoom={imageZoom}
            previewMode={selected.mode}
            title={selected.title}
          />
        </section>
      </div>
    </DialogContent>
  )
}

function MobileFileSelector({
  files,
  selectedId,
  onSelect,
}: {
  files: PreviewFile[]
  selectedId: string
  onSelect: (id: string) => void
}) {
  return (
    <div className="border-b px-4 py-3 lg:hidden">
      <Field>
        <FieldLabel htmlFor="mobile-document-select">Document</FieldLabel>
        <OptionSelect
          id="mobile-document-select"
          value={selectedId}
          onValueChange={onSelect}
          options={files.map((file, index) => ({ value: file.id, label: `${index + 1}. ${file.title}` }))}
        />
      </Field>
    </div>
  )
}

function ImageZoomControls({
  imageZoom,
  setImageZoom,
}: {
  imageZoom: number
  setImageZoom: (imageZoom: number) => void
}) {
  return (
    <div className="flex items-center gap-1">
      <Button
        aria-label="Zoom out"
        disabled={imageZoom <= 50}
        onClick={() => setImageZoom(Math.max(50, imageZoom - 25))}
        size="icon-sm"
        type="button"
        variant="outline"
      >
        <IconZoomOut />
      </Button>
      <Button
        onClick={() => setImageZoom(100)}
        size="sm"
        type="button"
        variant="outline"
      >
        {imageZoom}%
      </Button>
      <Button
        aria-label="Zoom in"
        disabled={imageZoom >= 200}
        onClick={() => setImageZoom(Math.min(200, imageZoom + 25))}
        size="icon-sm"
        type="button"
        variant="outline"
      >
        <IconZoomIn />
      </Button>
    </div>
  )
}

function PreviewBody({
  imageZoom,
  previewMode,
  title,
}: {
  imageZoom: number
  previewMode: PreviewMode
  title: string
}) {
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    if (loaded || failed || previewMode.kind === "unsupported") return
    const timer = window.setTimeout(() => setSlow(true), 12_000)
    return () => window.clearTimeout(timer)
  }, [loaded, failed, previewMode.kind])

  if (previewMode.kind === "unsupported" || failed) {
    return (
      <Empty className="min-h-0 flex-1 rounded-none border-0 bg-muted/50">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <IconFileOff />
          </EmptyMedia>
          <EmptyTitle>Preview unavailable</EmptyTitle>
          <EmptyDescription>
            {failed
              ? "We could not load this preview. Download the document above to view it."
              : "Download the document above to view this file type."}
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }

  return (
    <div
      className="relative min-h-0 flex-1 overflow-auto bg-muted/50"
      aria-busy={!loaded}
    >
      {!loaded ? (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-muted/50 p-6">
          <div
            aria-hidden="true"
            className="flex w-full max-w-sm flex-col gap-4 rounded-lg bg-card p-6 ring-1 ring-border"
          >
            <Skeleton className="h-4 w-2/3 motion-reduce:animate-none" />
            <Skeleton className="h-3 w-full motion-reduce:animate-none" />
            <Skeleton className="h-3 w-5/6 motion-reduce:animate-none" />
            <Skeleton className="h-32 w-full motion-reduce:animate-none" />
          </div>
          <div
            className="flex items-center gap-2 text-xs text-muted-foreground"
            role="status"
          >
            <Spinner
              aria-hidden="true"
              className="motion-reduce:animate-none"
            />
            {slow
              ? "Still loading. You can download the file above."
              : "Loading preview…"}
          </div>
        </div>
      ) : null}
      {previewMode.kind === "image" ? (
        <div className="flex min-h-full min-w-full items-center justify-center p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt={title}
            className={cn(
              "max-w-none rounded-lg bg-card ring-1 ring-border",
              !loaded && "opacity-0"
            )}
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
            referrerPolicy="no-referrer"
            src={previewMode.src}
            style={{ width: `${imageZoom}%` }}
          />
        </div>
      ) : (
        <iframe
          allow="fullscreen"
          className={cn("h-full w-full bg-card", !loaded && "opacity-0")}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          referrerPolicy="no-referrer"
          src={previewMode.src}
          title={title}
        />
      )}
    </div>
  )
}

function getPreviewLabel(previewMode: PreviewMode) {
  if (previewMode.kind === "image") return "Image preview"
  if (previewMode.kind === "frame") return "Embedded document preview"
  return "Download required"
}
