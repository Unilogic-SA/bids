"use client"
import { useState } from "react"
import { IconForms } from "@tabler/icons-react"
import { DocumentPreview } from "@/components/document-preview"
import { formatDocumentMeta, getDocumentTitle, previewFile } from "@/components/tender-documents"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { canFillIn, filledCopy, fillInHref } from "@/lib/fill-in/copies"
import type { ListedDocument } from "@/lib/tenders/types"
import type { BidFile } from "@/lib/workspace/files"

/** A long pack starts with these; the rest are one press away. */
const SHOWN = 4

/** The buyer's own documents, on the bid: read them, or fill in the PDFs. The filled copies go to Files below. */
export function BidDocuments({
  documents,
  files,
  bidId,
  ocid,
  closed,
  disabled,
  onLeave
}: {
  /** Null while they load. */
  documents: ListedDocument[] | null
  files: BidFile[]
  bidId: string
  ocid: string
  closed: boolean
  disabled: boolean
  onLeave: (href: string) => void
}) {
  const [viewing, setViewing] = useState<{ id: string; open: boolean }>({ id: "", open: false })
  const [all, setAll] = useState(false)
  if (documents === null)
    return (
      <section className="space-y-3 border-t pt-5" aria-hidden="true">
        <h3 className="text-sm font-medium">Tender documents</h3>
        <Skeleton className="h-13 w-full" />
      </section>
    )
  if (!documents.length) return null
  // One more than fits isn't worth a button.
  const listed = all || documents.length <= SHOWN + 1 ? documents : documents.slice(0, SHOWN)
  const fillIn = (document: ListedDocument) =>
    closed || !canFillIn(document) ? undefined : (
      <Button type="button" size="sm" className="shrink-0" disabled={disabled} onClick={() => onLeave(fillInHref({ bidId, documentId: document.id }))}>
        <IconForms data-icon="inline-start" />
        {filledCopy(files, document.id) ? "Keep filling in" : "Fill in"}
      </Button>
    )
  return (
    <section className="space-y-3 border-t pt-5" aria-labelledby="bid-documents-heading">
      <h3 id="bid-documents-heading" className="text-sm font-medium">Tender documents</h3>
      <ul className="divide-y rounded-lg border bg-popover">
        {listed.map((document) => (
          <li key={document.id} className="flex min-h-13 items-center gap-2 py-1.5 pr-3 pl-3">
            <div className="min-w-0 flex-1">
              <button
                type="button"
                title={getDocumentTitle(document)}
                aria-label={`Open ${getDocumentTitle(document)}`}
                className="block max-w-full truncate rounded-sm text-left text-sm leading-5 font-medium text-primary underline-offset-2 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                onClick={() => setViewing({ id: document.id, open: true })}
              >
                {getDocumentTitle(document)}
              </button>
              <p className="truncate text-xs leading-4 text-muted-foreground">{formatDocumentMeta(document)}</p>
            </div>
            {fillIn(document)}
          </li>
        ))}
      </ul>
      {listed.length < documents.length ? (
        <Button type="button" size="sm" variant="outline" onClick={() => setAll(true)}>
          Show all {documents.length}
        </Button>
      ) : null}
      <DocumentPreview
        files={documents.map((document) => previewFile(document, ocid, fillIn(document)))}
        label="Tender documents"
        open={viewing.open}
        onOpenChange={(open) => setViewing((current) => ({ ...current, open }))}
        selectedId={viewing.id}
        onSelect={(id) => setViewing({ id, open: true })}
      />
    </section>
  )
}
