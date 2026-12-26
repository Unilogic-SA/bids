"use client"

import { useEffect, useState } from "react"
import { IconForms } from "@tabler/icons-react"
import { toast } from "sonner"

import { useAccount } from "@/components/account/account-provider"
import { useEmailGate } from "@/components/account/email-gate"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { useWorkspace } from "@/components/workspace/workspace-provider"
import { trackUmamiEvent } from "@/lib/analytics"
import { filledCopy, fillInHref } from "@/lib/fill-in/copies"
import { fetchAgain } from "@/lib/read-again"
import type { BidFile } from "@/lib/workspace/files"

/** Where one tender stands for filling in its forms: saved or not, and which forms already have a copy. */
export function useFillIn(ocid: string, shown: boolean) {
  const { account } = useAccount()
  const workspace = useWorkspace()
  const { register, companyId } = workspace
  useEffect(() => register(ocid), [register, ocid])
  const state = workspace.status(ocid)
  const signedIn = account.status === "signed-in"
  const bid = signedIn && state.bid && !state.bid.archived_at ? state.bid : null
  const bidId = bid?.id ?? null
  const [read, setRead] = useState<{ bidId: string; files: BidFile[] } | null>(null)
  useEffect(() => {
    if (!shown || !bidId || !companyId) return
    const controller = new AbortController()
    fetchAgain(`/api/workspace/files?${new URLSearchParams({ company: companyId, bid: bidId })}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (response.ok) setRead({ bidId, files: ((await response.json()) as { files: BidFile[] }).files })
      })
      // Only the button's words depend on this; the form opens the copy either way.
      .catch(() => {})
    return () => controller.abort()
  }, [shown, bidId, companyId])
  return {
    ocid,
    bid,
    archived: signedIn && state.bid?.archived_at ? state.bid : null,
    files: read && read.bidId === bidId ? read.files : [],
    guest: account.status === "signed-out",
    waiting: account.status === "loading" || (signedIn && !state.ready && !state.error) || state.pending,
    unavailable: account.status === "unavailable"
  }
}

/** Fill in a tender's form. One that isn't saved yet is saved in the same press. */
export function FillInButton({ document, fillIn }: { document: { id: string }; fillIn: ReturnType<typeof useFillIn> }) {
  const { ocid, bid, archived, files, guest, waiting, unavailable } = fillIn
  const workspace = useWorkspace()
  const gate = useEmailGate()
  const [saving, setSaving] = useState(false)
  if (bid)
    return (
      <Button asChild size="sm">
        {/* A plain link: the browser then warns before unsaved work is lost on the way back. */}
        <a href={fillInHref({ bidId: bid.id, documentId: document.id })} data-umami-event="form_fill_in_open">
          <IconForms data-icon="inline-start" />
          {filledCopy(files, document.id) ? "Keep filling in" : "Fill in"}
        </a>
      </Button>
    )

  async function save() {
    trackUmamiEvent("form_save_and_fill_in", { ocid })
    if (guest) return gate.requestAccount({ kind: "save", ocid, document: document.id })
    setSaving(true)
    const result = archived ? await workspace.update(archived.id, archived.version, { archive: false }) : await workspace.save(ocid)
    if (result.ok && result.bid) return window.location.assign(fillInHref({ bidId: result.bid.id, documentId: document.id }))
    setSaving(false)
    if (!result.ok) toast.error(result.message)
  }

  return (
    <Button type="button" size="sm" disabled={waiting || unavailable || saving} onClick={() => void save()}>
      {saving ? <Spinner data-icon="inline-start" /> : <IconForms data-icon="inline-start" />}
      Save and fill in
    </Button>
  )
}
