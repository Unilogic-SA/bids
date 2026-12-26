"use client"

import { useState, type ReactNode } from "react"
import {
  IconChevronRight,
  IconExternalLink,
  IconFileText,
  IconFileOff,
} from "@tabler/icons-react"

import { DocumentPreview, type PreviewFile, type PreviewMode } from "@/components/document-preview"
import { FillInButton, useFillIn } from "@/components/fill-in/fill-in-button"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { ScrollArea } from "@/components/ui/scroll-area"
import { canFillIn } from "@/lib/fill-in/copies"
import { formatDate } from "@/lib/tenders/format"
import type { ListedDocument, TenderDetail, TenderDocument } from "@/lib/tenders/types"
import { cn } from "@/lib/utils"

const IMAGE_EXTENSIONS = new Set(["gif", "jpeg", "jpg", "png", "webp"])
const OFFICE_EXTENSIONS = new Set([
  "doc",
  "docx",
  "odp",
  "ods",
  "odt",
  "pot",
  "potx",
  "pps",
  "ppsx",
  "ppt",
  "pptx",
  "rtf",
  "xls",
  "xlsm",
  "xlsx",
])
const DIRECT_FRAME_EXTENSIONS = new Set([
  "csv",
  "htm",
  "html",
  "json",
  "pdf",
  "text",
  "txt",
  "xml",
])

export function TenderDocuments({
  documents,
  sourceUrl,
  tender,
  closed = false,
}: {
  documents: TenderDocument[]
  sourceUrl?: string
  tender: TenderDetail
  closed?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [selectedDocumentId, setSelectedDocumentId] = useState(
    documents[0]?.id || ""
  )
  const fillIn = useFillIn(tender.ocid, open && !closed)
  const files = documents.map((document) =>
    previewFile(document, tender.ocid, !closed && canFillIn(document) ? <FillInButton document={document} fillIn={fillIn} /> : undefined)
  )

  function openDocument(documentId: string) {
    setSelectedDocumentId(documentId)
    setOpen(true)
  }

  return (
    <>
      <Card className="gap-0">
        <CardHeader className="border-b">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-heading text-base font-medium">Documents</h2>
            <Badge variant="secondary">{documents.length}</Badge>
          </div>
          {documents.length > 0 ? (
            <p className="text-sm text-muted-foreground">
              {closed
                ? "This tender has closed. The files stay available for reference."
                : "Preview the files before preparing your bid."}
            </p>
          ) : null}
        </CardHeader>
        <CardContent className="px-2 pt-2">
          {documents.length > 0 ? (
            <>
              <ScrollArea
                className={cn(
                  "[&_[data-slot=scroll-area-viewport]]:overscroll-contain",
                  // Radix lays the viewport's inner div out as a table, which lets a long
                  // file name push the row past the card. A block keeps it inside.
                  "[&_[data-slot=scroll-area-viewport]>div]:block!",
                  documents.length > 3 && "h-80 sm:h-96"
                )}
                type="always"
              >
                <ul
                  aria-label="Bid documents"
                  className="flex flex-col gap-1 pr-2"
                >
                  {documents.map((document) => (
                    <li key={document.id}>
                      <DocumentSummary
                        document={document}
                        onOpen={() => openDocument(document.id)}
                      />
                    </li>
                  ))}
                </ul>
              </ScrollArea>

              <DocumentPreview
                files={files}
                label="Tender documents"
                open={open}
                onOpenChange={setOpen}
                selectedId={selectedDocumentId}
                onSelect={setSelectedDocumentId}
              />
            </>
          ) : (
            <Empty className="gap-3 border-0 px-3 py-5">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <IconFileOff />
                </EmptyMedia>
                <EmptyTitle>No documents listed</EmptyTitle>
                <EmptyDescription>
                  Document links weren’t supplied with this notice.
                  {sourceUrl
                    ? " Check eTenders for the bid pack."
                    : " Check with the buyer for the bid pack."}
                </EmptyDescription>
              </EmptyHeader>
              {sourceUrl ? (
                <Button asChild size="sm">
                  <a
                    href={sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-umami-event="tender_source_open"
                    data-umami-event-location="documents_empty"
                    data-umami-event-ocid={tender.ocid}
                  >
                    <IconExternalLink data-icon="inline-start" />
                    View on eTenders
                  </a>
                </Button>
              ) : null}
            </Empty>
          )}
        </CardContent>
      </Card>
    </>
  )
}

function DocumentSummary({
  document,
  onOpen,
}: {
  document: TenderDocument
  onOpen: () => void
}) {
  // The whole row opens the preview; the blue name shows it can be clicked.
  return (
    <Button
      aria-label={`Preview ${getDocumentTitle(document)}`}
      className="group h-auto max-md:h-auto w-full min-w-0 cursor-pointer justify-start gap-2.5 px-2 py-3 text-left whitespace-normal"
      onClick={onOpen}
      type="button"
      variant="ghost"
    >
      <IconFileText
        aria-hidden="true"
        className="size-5 self-start text-primary"
      />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="line-clamp-3 break-words text-sm font-medium leading-5 text-primary underline-offset-2 group-hover:underline">
          {getDocumentTitle(document)}
        </span>
        <span className="text-xs font-normal leading-4 text-muted-foreground">
          {formatDocumentMeta(document)}
        </span>
      </span>
      <IconChevronRight
        aria-hidden="true"
        className="size-3.5 text-muted-foreground"
      />
    </Button>
  )
}

/** A tender document as the preview window shows it. */
export function previewFile(document: ListedDocument, ocid: string, action?: ReactNode): PreviewFile {
  return {
    id: document.id,
    title: getDocumentTitle(document),
    meta: formatDocumentMeta(document),
    mode: getPreviewMode(document),
    download: {
      "data-umami-event": "tender_document_download",
      "data-umami-event-extension": document.file_extension || "unknown",
      "data-umami-event-index": String(document.document_index),
      "data-umami-event-ocid": ocid,
      "data-umami-event-source": document.document_source || "unknown",
      download: document.file_name || undefined,
      href: document.document_url,
      rel: "noreferrer",
      target: "_blank",
    },
    action,
  }
}

function getPreviewMode(document: ListedDocument): PreviewMode {
  const extension = getDocumentExtension(document)

  if (IMAGE_EXTENSIONS.has(extension)) {
    return {
      kind: "image",
      src: document.document_url,
    }
  }

  if (OFFICE_EXTENSIONS.has(extension)) {
    return {
      kind: "frame",
      src: `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(
        document.document_url
      )}`,
    }
  }

  if (DIRECT_FRAME_EXTENSIONS.has(extension)) {
    return {
      kind: "frame",
      src:
        extension === "pdf"
          ? getPdfPreviewUrl(document.document_url)
          : document.document_url,
    }
  }

  return { kind: "unsupported" }
}

export function getDocumentTitle(document: ListedDocument) {
  return (
    cleanText(document.document_title) ||
    cleanText(document.file_name) ||
    "Document"
  )
}

export function formatDocumentMeta(document: ListedDocument) {
  const metadata = [
    cleanText(document.file_extension).toLocaleUpperCase("en-ZA"),
    cleanText(document.file_size_text),
    document.date_published
      ? `Published ${formatDate(document.date_published)}`
      : "",
  ].filter(Boolean)

  return metadata.length ? metadata.join(" / ") : "Details not supplied"
}

function getDocumentExtension(document: ListedDocument) {
  const extension = normalizeExtension(document.file_extension)
  if (extension) return extension

  return normalizeExtension(getFileNameFromUrl(document.document_url))
}

function getFileNameFromUrl(value: string) {
  try {
    const url = new URL(value)
    const downloadedFileName = url.searchParams.get("downloadedFileName")

    return downloadedFileName || url.pathname.split("/").pop() || ""
  } catch {
    return value
  }
}

function normalizeExtension(value?: string | null) {
  const candidate = cleanText(value).toLowerCase().replace(/^\./, "")
  const extension = candidate.includes(".")
    ? candidate.split(".").pop() || ""
    : candidate

  return extension.replace(/[^a-z0-9]/g, "")
}

function getPdfPreviewUrl(value: string) {
  const params = new URLSearchParams({ url: value })

  return `/api/document-preview?${params.toString()}#toolbar=1&navpanes=0`
}

function cleanText(value?: string | null) {
  return value?.replace(/\s+/g, " ").trim() || ""
}
