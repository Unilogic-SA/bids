"use client"

import { useState } from "react"
import { IconFile, IconFileSpreadsheet, IconFileText, IconPhoto, IconX } from "@tabler/icons-react"

import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
  AttachmentTrigger,
} from "@/components/ui/attachment"
import { Spinner } from "@/components/ui/spinner"
import { fileSizeText } from "@/lib/services/files"
import { cn } from "@/lib/utils"

type Shown = { id?: string; name: string; mime: string; size: number }
/** "view" opens the file in a tab when the browser can show it; "thumb" is the small picture in the chat. */
export type FileHref = (fileId: string, use: "view" | "save" | "thumb") => string

const isImage = (mime: string) => mime.startsWith("image/")
/** A photo straight off a phone can be several megabytes; those show as a file instead of a picture. */
const THUMB_MAX_BYTES = 1_500_000

function FileIcon({ mime }: { mime: string }) {
  if (isImage(mime)) return <IconPhoto />
  if (mime.includes("sheet") || mime.includes("excel") || mime === "text/csv") return <IconFileSpreadsheet />
  return mime === "application/pdf" || mime.includes("word") || mime === "text/plain" ? <IconFileText /> : <IconFile />
}

const KINDS: [RegExp, string][] = [[/pdf/, "PDF"], [/word/, "Word"], [/sheet|excel/, "Excel"], [/csv/, "CSV"], [/image/, "Photo"], [/text/, "Text"]]
export const fileKind = (mime: string) => KINDS.find(([pattern]) => pattern.test(mime))?.[1] ?? "File"

/** A file someone sent. Opens in a new tab: PDFs and photos show, everything else downloads. */
export function FileCard({ file, href, picture = true, className }: { file: Shown; href: FileHref; picture?: boolean; className?: string }) {
  const [broken, setBroken] = useState(false)
  const viewable = isImage(file.mime) || file.mime === "application/pdf"
  const thumb = picture && file.id && isImage(file.mime) && file.size <= THUMB_MAX_BYTES && !broken
  const link = file.id ? (
    <AttachmentTrigger asChild>
      <a
        href={href(file.id, viewable ? "view" : "save")}
        target="_blank"
        rel="noopener"
        aria-label={`Open ${file.name}`}
        className="rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50"
      />
    </AttachmentTrigger>
  ) : null

  if (thumb)
    return (
      <Attachment orientation="vertical" className={cn("w-44 text-left", className)}>
        <AttachmentMedia variant="image">
          {/* A private file behind its own link, so next/image can't fetch it. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={href(file.id!, "thumb")} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} />
        </AttachmentMedia>
        <AttachmentContent className="w-full!">
          <AttachmentTitle>{file.name}</AttachmentTitle>
        </AttachmentContent>
        {link}
      </Attachment>
    )
  return (
    <Attachment className={cn("w-64 text-left", className)}>
      <AttachmentMedia>
        <FileIcon mime={file.mime} />
      </AttachmentMedia>
      <AttachmentContent>
        <AttachmentTitle>{file.name}</AttachmentTitle>
        <AttachmentDescription>
          {fileKind(file.mime)} · {fileSizeText(file.size)}
        </AttachmentDescription>
      </AttachmentContent>
      {link}
    </Attachment>
  )
}

export type DraftFile = { key: string; name: string; mime: string; size: number; path: string | null; problem: string | null }

/** A file picked for the next message, while it uploads and once it has. */
export function DraftFileCard({ file, onRemove }: { file: DraftFile; onRemove: () => void }) {
  const state = file.problem ? "error" : file.path ? "done" : "uploading"
  return (
    <Attachment size="sm" state={state} className="w-56">
      <AttachmentMedia>{state === "uploading" ? <Spinner /> : <FileIcon mime={file.mime} />}</AttachmentMedia>
      <AttachmentContent>
        <AttachmentTitle>{file.name}</AttachmentTitle>
        <AttachmentDescription className={cn(state === "error" && "whitespace-normal")}>
          {file.problem ?? (state === "uploading" ? "Uploading…" : fileSizeText(file.size))}
        </AttachmentDescription>
      </AttachmentContent>
      <AttachmentActions className="pr-1">
        <AttachmentAction aria-label={`Remove ${file.name}`} onClick={onRemove}>
          <IconX />
        </AttachmentAction>
      </AttachmentActions>
    </Attachment>
  )
}
