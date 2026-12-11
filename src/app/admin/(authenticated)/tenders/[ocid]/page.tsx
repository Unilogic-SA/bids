import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { SiteHeader } from "@/components/site-header"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { requireAdminSession } from "@/lib/admin/auth"
import { loadTender } from "@/lib/admin/tenders"
import { parseOcid } from "@/lib/admin/tenders-rules"
import { createServiceRoleClient } from "@/lib/supabase/server"
import { buildTenderPath } from "@/lib/tenders/format"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Tender", robots: { index: false, follow: false, googleBot: { index: false, follow: false } } }

const LINK_FIELDS = ["detail_url", "original_source_url", "source_listing_url"] as const

function show(value: unknown) {
  if (value === null || value === undefined || value === "") return "—"
  if (typeof value === "object") return JSON.stringify(value)
  return String(value)
}

function safeHref(value: unknown) {
  return typeof value === "string" && /^https?:\/\//.test(value) ? value : null
}

export default async function AdminTenderPage({ params }: { params: Promise<{ ocid: string }> }) {
  const ocid = parseOcid((await params).ocid)
  if (!ocid) notFound()
  await requireAdminSession(`/admin/tenders/${encodeURIComponent(ocid)}`)
  const { tender, documents, failed } = await loadTender(createServiceRoleClient(), ocid)
  if (!failed && !tender) notFound()

  return (
    <>
      <SiteHeader title="Tender" />
      <div className="flex flex-1 flex-col gap-6 px-4 py-6 lg:px-6">
        <Link href="/admin/tenders" className="text-sm underline underline-offset-4">
          Back to Tenders
        </Link>
        {failed || !tender ? (
          <Alert variant="destructive">
            <AlertDescription>This tender couldn&apos;t be loaded. Refresh the page.</AlertDescription>
          </Alert>
        ) : (
          <>
            <div className="flex flex-col gap-2">
              <h2 className="text-2xl font-semibold tracking-tight">{tender.title || tender.tender_no}</h2>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                <Link href={buildTenderPath(tender.ocid)} className="underline underline-offset-4">
                  Public page
                </Link>
                {LINK_FIELDS.map((field) => {
                  const href = safeHref(tender[field])
                  return href ? (
                    <a key={field} href={href} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                      {field === "detail_url" ? "eTenders notice" : field === "original_source_url" ? "Original source" : "Source listing"}
                    </a>
                  ) : null
                })}
              </div>
            </div>

            <section className="flex flex-col gap-2" aria-labelledby="fields-heading">
              <h3 id="fields-heading" className="text-lg font-semibold">
                Stored fields
              </h3>
              <dl className="grid gap-x-6 gap-y-2 rounded-lg border p-4 text-sm sm:grid-cols-[minmax(10rem,auto)_1fr]">
                {Object.entries(tender)
                  .sort(([a], [b]) => a.localeCompare(b))
                  .map(([key, value]) => (
                    <div key={key} className="contents">
                      <dt className="font-mono text-xs text-muted-foreground sm:pt-0.5">{key}</dt>
                      <dd className="break-words">{show(value)}</dd>
                    </div>
                  ))}
              </dl>
            </section>

            <section className="flex flex-col gap-2" aria-labelledby="documents-heading">
              <h3 id="documents-heading" className="text-lg font-semibold">
                Documents
              </h3>
              {documents.length === 0 ? (
                <p className="text-sm text-muted-foreground">No documents stored.</p>
              ) : (
                <ul className="flex flex-col divide-y rounded-lg border text-sm">
                  {documents.map((document) => {
                    const href = safeHref(document.document_url)
                    const label = document.document_title || document.file_name || "Document"
                    return (
                      <li key={document.document_url} className="px-4 py-2">
                        {href ? (
                          <a href={href} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                            {label}
                          </a>
                        ) : (
                          label
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </>
  )
}
