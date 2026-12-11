"use client"
import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { IconBookmark, IconArrowRight } from "@tabler/icons-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { workspaceLabel } from "@/lib/auth/account-state"
import { useAccount } from "@/components/account/account-provider"
import { useWorkspace } from "@/components/workspace/workspace-provider"
import { useEmailGate } from "@/components/account/email-gate"
import { trackUmamiEvent } from "@/lib/analytics"

// `secondary` demotes Save on closed tenders, where saving is for reference only.
export function TenderBookmarkButton({ ocid, secondary = false }: { ocid: string; secondary?: boolean }) {
  const { account } = useAccount()
  const workspace = useWorkspace()
  const router = useRouter()
  const gate = useEmailGate()
  const { register } = workspace
  useEffect(() => register(ocid), [register, ocid])
  const remote = workspace.status(ocid)
  const destination = account.status === "signed-in" ? workspaceLabel(account.workspace.name) : "your workspace"
  const signedIn = account.status === "signed-in"
  const guest = account.status === "signed-out"
  const bookmarked = signedIn && Boolean(remote.bid && !remote.bid.archived_at)
  // Save works while the account or saved state is still loading: the click is
  // held and runs as soon as they arrive, so the button never sits faded.
  const waiting = account.status === "loading" || (signedIn && !remote.ready)
  const [queued, setQueued] = useState(false)
  const disabled = account.status === "unavailable" || remote.pending || queued
  const latestSave = useRef<() => Promise<void>>(async () => {})
  const running = useRef(false)
  async function save() {
    // Signed-out visitors get an account (email only) instead of a device-only save;
    // the gate saves this tender once the workspace exists.
    if (guest) {
      gate.requestAccount({ kind: "save", ocid })
      return
    }
    if (!signedIn) return
    if (remote.error) {
      workspace.refresh()
      toast("Saved state could not be loaded. Retrying…")
      return
    }
    const result = remote.bid?.archived_at
      ? await workspace.update(remote.bid.id, remote.bid.version, {
          archive: false
        })
      : await workspace.save(ocid)
    if (!result.ok) {
      toast.error(result.message, {
        action: { label: "Retry", onClick: () => void save() }
      })
      return
    }
    trackUmamiEvent("tender_bookmark_added", { ocid })
    if (result.bid)
      toast.success(`Saved to ${destination}`, {
        action: {
          label: "View",
          onClick: () => router.push(`/workspace?bid=${result.bid!.id}`)
        }
      })
  }
  useEffect(() => {
    latestSave.current = save
  })
  useEffect(() => {
    if (!queued || waiting || running.current) return
    running.current = true
    void (async () => {
      try {
        if (!bookmarked) await latestSave.current()
      } finally {
        running.current = false
        setQueued(false)
      }
    })()
  }, [queued, waiting, bookmarked])
  function press() {
    if (waiting) setQueued(true)
    else void save()
  }
  if (bookmarked && !remote.pending)
    return (
      <Button
        asChild
        size="sm"
        className="cursor-pointer"
      >
        <Link
          href={
            signedIn && remote.bid
              ? `/workspace?bid=${remote.bid.id}`
              : "/workspace"
          }
        >
          View in workspace
          <IconArrowRight data-icon="inline-end" />
        </Link>
      </Button>
    )
  return (
    <Button
      aria-label={
        remote.bid?.archived_at ? `Restore to ${destination}` : `Save to ${destination}`
      }
      className="min-w-18 cursor-pointer disabled:cursor-not-allowed sm:min-w-28"
      onClick={press}
      disabled={disabled}
      size="sm"
      type="button"
      variant={secondary ? "outline" : "default"}
    >
      <IconBookmark data-icon="inline-start" />
      {remote.pending || queued
        ? "Saving…"
        : signedIn && remote.error
          ? "Retry save status"
          : remote.bid?.archived_at
            ? "Restore"
            : "Save"}
    </Button>
  )
}
