"use client"

import dynamic from "next/dynamic"
import { useEffect, useRef, useState, type ReactNode } from "react"
import { toast } from "sonner"

import { useAccount } from "@/components/account/account-provider"
import { LoadFailure } from "@/components/load-failure"
import { PAGE_CONTAINER } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Spinner } from "@/components/ui/spinner"
import { splitFileName } from "@/lib/workspace/files"
import { fillInHref } from "@/lib/fill-in/copies"
import type { FillIn } from "@/lib/fill-in/read"
import { saveFilledCopy } from "@/lib/fill-in/save"
import { posthog } from "@/lib/posthog"
import { fetchAgain } from "@/lib/read-again"
import { addFilledCopy, requestBidFileUpload } from "@/lib/workspace/file-actions"
import { putFile } from "@/lib/workspace/file-uploads"
import { cn } from "@/lib/utils"

const opening = (
  <Frame>
    <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
      <Spinner aria-hidden="true" />Opening the document…
    </p>
  </Frame>
)
// Only the browser reads and writes PDFs. The check keeps the editor out of the Worker, which `ssr: false` alone does not.
const FillInEditor = dynamic(async () => (typeof window === "undefined" ? () => null : (await import("./fill-in-editor")).FillInEditor), { ssr: false, loading: () => opening })

function Frame({ children }: { children: ReactNode }) {
  return <main className={cn(PAGE_CONTAINER, "py-8")}>{children}</main>
}

type Asked = { bidId: string; fileId: string | null; documentId: string | null }

/** The Fill in screen for a tender's form, or for the copy of it on the bid. */
export function FillInPage(asked: Asked) {
  const { account, refreshAccount } = useAccount()
  if (account.status === "loading") return opening
  if (account.status === "unavailable")
    return (
      <Frame>
        <LoadFailure onRetry={() => refreshAccount()}>{account.message}</LoadFailure>
      </Frame>
    )
  if (account.status === "signed-out") {
    const next = fillInHref(asked.fileId ? { bidId: asked.bidId, fileId: asked.fileId } : { bidId: asked.bidId, documentId: asked.documentId! })
    return (
      <Message title="Fill in" description="Sign in to open this form from your bid." action={{ href: `/sign-in?next=${encodeURIComponent(next)}`, label: "Sign in" }} />
    )
  }
  return <FillInLoader key={`${account.workspace.id}:${asked.bidId}:${asked.fileId}:${asked.documentId}`} {...asked} companyId={account.workspace.id} userId={account.user.id} />
}

function Message({ title, description, action }: { title: string; description: string; action: { href: string; label: string } }) {
  return (
    <Frame>
      <Empty className="items-start justify-start gap-3 px-0 text-left">
        <EmptyHeader className="max-w-xl items-start gap-2">
          <EmptyTitle className="text-2xl font-semibold">{title}</EmptyTitle>
          <EmptyDescription className="text-sm leading-6">{description}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent className="flex-row flex-wrap items-start">
          <Button asChild><a href={action.href}>{action.label}</a></Button>
        </EmptyContent>
      </Empty>
    </Frame>
  )
}

function FillInLoader({ bidId, fileId, documentId, companyId, userId }: Asked & { companyId: string; userId: string }) {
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
      <Frame>
        <LoadFailure
          onRetry={() => {
            setForm(null)
            setAttempt((value) => value + 1)
          }}
        >
          This document could not be opened. Try again.
        </LoadFailure>
      </Frame>
    )
  if (form === "missing")
    return (
      <Message
        title="This document isn’t available"
        description="It may have been deleted from the bid, or taken off the tender."
        action={{ href: `/workspace?bid=${bidId}`, label: "Go to the bid" }}
      />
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
