"use client"

import dynamic from "next/dynamic"
import Link from "next/link"
import { useEffect, useRef, useState, type ReactNode } from "react"
import { toast } from "sonner"

import { useAccount } from "@/components/account/account-provider"
import { LoadFailure } from "@/components/load-failure"
import { PageBody, PageHeader } from "@/components/page-header"
import { PageMessage, SignedOutPage } from "@/components/page-message"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { splitFileName } from "@/lib/workspace/files"
import { fillInHref } from "@/lib/fill-in/copies"
import type { FillIn } from "@/lib/fill-in/read"
import { saveFilledCopy } from "@/lib/fill-in/save"
import { posthog } from "@/lib/posthog"
import { fetchAgain } from "@/lib/read-again"
import { addFilledCopy, requestBidFileUpload } from "@/lib/workspace/file-actions"
import { putFile } from "@/lib/workspace/file-uploads"

/** Laid out like the screen it turns into, so nothing jumps when the document is there. */
const opening = (
  <main className="fixed inset-0 z-40 flex flex-col bg-background" aria-busy="true">
    <div className="flex min-h-12 shrink-0 items-center gap-2 border-b px-3 py-2" aria-hidden="true">
      <Skeleton className="h-(--control-sm) w-14" />
      <Skeleton className="h-5 w-48" />
    </div>
    <p className="flex min-h-0 flex-1 items-center justify-center gap-2 p-6 text-sm text-muted-foreground" role="status">
      <Spinner aria-hidden="true" />Opening the document…
    </p>
  </main>
)
// Only the browser reads and writes PDFs. The check keeps the editor out of the Worker, which `ssr: false` alone does not.
const FillInEditor = dynamic(async () => (typeof window === "undefined" ? () => null : (await import("./fill-in-editor")).FillInEditor), { ssr: false, loading: () => opening })

function Failed({ children, onRetry }: { children: ReactNode; onRetry: () => void }) {
  return (
    <main className="w-full min-w-0">
      <PageHeader title="Fill in" />
      <PageBody>
        <LoadFailure onRetry={onRetry}>{children}</LoadFailure>
      </PageBody>
    </main>
  )
}

type Asked = { bidId: string; fileId: string | null; documentId: string | null }

/** The Fill in screen for a tender's form, or for the copy of it on the bid. */
export function FillInPage({ footer, ...asked }: Asked & { footer: ReactNode }) {
  const { account, refreshAccount } = useAccount()
  if (account.status === "loading") return opening
  if (account.status === "unavailable")
    return (
      <>
        <Failed onRetry={() => refreshAccount()}>{account.message}</Failed>
        {footer}
      </>
    )
  if (account.status === "signed-out")
    return (
      <>
        <SignedOutPage
          title="Fill in"
          description="Sign in to open this form from your bid."
          next={fillInHref(asked.fileId ? { bidId: asked.bidId, fileId: asked.fileId } : { bidId: asked.bidId, documentId: asked.documentId! })}
        />
        {footer}
      </>
    )
  return <FillInLoader key={`${account.workspace.id}:${asked.bidId}:${asked.fileId}:${asked.documentId}`} {...asked} companyId={account.workspace.id} userId={account.user.id} footer={footer} />
}

function FillInLoader({ bidId, fileId, documentId, companyId, userId, footer }: Asked & { companyId: string; userId: string; footer: ReactNode }) {
  const [form, setForm] = useState<FillIn | "missing" | "error" | null>(null)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    const from: Record<string, string> = fileId ? { file: fileId } : { document: documentId! }
    fetchAgain(`/api/workspace/fill-in?${new URLSearchParams({ company: companyId, bid: bidId, ...from })}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (response.status === 404) return setForm("missing")
        if (!response.ok) throw new Error("Document unavailable")
        setForm((await response.json()) as FillIn)
      })
      .catch(() => {
        if (!controller.signal.aborted) setForm("error")
      })
    return () => controller.abort()
  }, [companyId, bidId, fileId, documentId, attempt])

  if (!form) return opening
  if (form === "error")
    return (
      <>
        <Failed
          onRetry={() => {
            setForm(null)
            setAttempt((value) => value + 1)
          }}
        >
          This document could not be opened.
        </Failed>
        {footer}
      </>
    )
  if (form === "missing")
    return (
      <>
        <PageMessage title="Document not found" description="It may have been deleted from the bid, or taken off the tender.">
          <Button asChild>
            <Link href={`/workspace?bid=${bidId}`}>Back to the bid</Link>
          </Button>
        </PageMessage>
        {footer}
      </>
    )
  return <FillInForm form={form} bidId={bidId} companyId={companyId} userId={userId} />
}

function FillInForm({ form, bidId, companyId, userId }: { form: FillIn; bidId: string; companyId: string; userId: string }) {
  // The copy a save replaces: the one opened, then each one saved from here.
  const copy = useRef(form.copy)
  const [name, setName] = useState(form.copy?.name ?? form.name)

  async function load() {
    const response = await fetch(
      copy.current
        ? `/api/workspace/files/${copy.current.id}?${new URLSearchParams({ company: companyId, as: "view" })}`
        : `/api/document-preview?${new URLSearchParams({ url: form.documentUrl! })}`,
    )
    if (!response.ok) throw new Error("Document unavailable")
    return new Uint8Array(await response.arrayBuffer())
  }

  async function save(bytes: Uint8Array) {
    const result = await saveFilledCopy(bytes, name, {
      request: (file) => requestBidFileUpload(companyId, bidId, file),
      put: putFile,
      add: (id, saved) => addFilledCopy(companyId, bidId, { id, name: saved, filledFrom: form.documentId, replaces: copy.current?.id ?? null }),
    })
    if (!result.ok) {
      toast.error(result.message)
      return false
    }
    posthog.capture("form_filled_in", { first: !copy.current, moved: result.moved })
    copy.current = result.file
    setName(result.file.name)
    if (result.alone) toast.success("Saved to the bid", { description: result.moved ? "The bid is now at Preparing." : undefined })
    else toast.warning("Someone else saved this form too", { description: `Both copies are on the bid. Yours is ${result.file.name}.` })
    return true
  }

  return (
    <FillInEditor
      load={load}
      title={splitFileName(name)[0]}
      downloadName={name}
      signer={userId}
      back={{ href: `/workspace?bid=${bidId}`, label: "Bid" }}
      onSave={save}
    />
  )
}
