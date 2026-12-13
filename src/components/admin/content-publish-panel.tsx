"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useState, useTransition } from "react"
import { IconCloudUpload } from "@tabler/icons-react"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { COPY_KEYS, isCopyKey } from "@/lib/content/copy-keys"
import type { PendingDraft, PublishRow } from "@/lib/content/publish"
import { publishContent, refreshContentPublish } from "@/lib/content/publish-actions"
import type { DraftConflict } from "@/lib/content/publish-plan"
import { isPublishInFlight, PUBLISH_STATUS_LABELS } from "@/lib/content/publish-status"
import { cn } from "@/lib/utils"
import { ADMIN_CARD, ADMIN_LIST, ADMIN_ROW, AdminEmpty, AdminSection } from "./parts"

const POLL_MS = 15_000

const timeFormat = new Intl.DateTimeFormat("en-ZA", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Johannesburg" })

const KIND_LABELS: Record<PendingDraft["kind"], string> = { copy: "Site copy", guide: "Guide", image: "Image" }
const draftName = (draft: { kind: PendingDraft["kind"]; key: string }) => (draft.kind === "copy" && isCopyKey(draft.key) ? `${COPY_KEYS[draft.key].page}: ${COPY_KEYS[draft.key].label}` : draft.key)
const draftHref = (draft: PendingDraft) =>
  draft.kind === "guide" ? `/admin/content/guides/${encodeURIComponent(draft.key)}` : draft.kind === "image" ? "/admin/content/images" : "/admin/content/copy"

export function ContentPublishPanel({ configured, pending, publishes }: { configured: boolean; pending: PendingDraft[]; publishes: PublishRow[] }) {
  const router = useRouter()
  const [message, setMessage] = useState("")
  const [conflicts, setConflicts] = useState<DraftConflict[]>([])
  const [working, startTransition] = useTransition()
  const inFlight = publishes.find((publish) => isPublishInFlight(publish.status))

  // While a publish is on its way, check GitHub every 15 seconds.
  useEffect(() => {
    if (!inFlight) return
    let cancelled = false
    const tick = async () => {
      const result = await refreshContentPublish({ publishId: inFlight.id }).catch(() => null)
      if (cancelled || !result) return
      if ("ok" in result && result.ok === false) {
        setMessage(result.message)
        return
      }
      router.refresh()
    }
    const timer = window.setInterval(tick, POLL_MS)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [inFlight, router])

  const publish = () => {
    setMessage("")
    setConflicts([])
    startTransition(async () => {
      const result = await publishContent({}).catch(() => ({ ok: false as const, message: "That didn't go through. Check your connection and try again." }))
      if (!result.ok) {
        setMessage(result.message)
        if ("conflicts" in result && result.conflicts) setConflicts(result.conflicts)
        return
      }
      toast.success("Publishing. It's live in about 6 to 8 minutes.")
      router.refresh()
    })
  }

  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <AdminSection title="Waiting to publish">
        {pending.length === 0 ? (
          <AdminEmpty icon={IconCloudUpload} title="Nothing to publish">
            Change site copy or a guide and save it, and it shows here.
          </AdminEmpty>
        ) : (
          <>
            <ul className={ADMIN_LIST}>
              {pending.map((draft) => (
                <li key={`${draft.kind}:${draft.key}`}>
                  <Link href={draftHref(draft)} className={cn(ADMIN_ROW, "flex items-center justify-between gap-3 px-4 py-3 text-sm")}>
                    <span className="grid min-w-0">
                      <span className="truncate font-medium">{draftName(draft)}</span>
                      <span className="text-xs text-muted-foreground">{KIND_LABELS[draft.kind]}</span>
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground tabular-nums">Saved {timeFormat.format(new Date(draft.updatedAt))}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <Button type="button" className="self-start" disabled={!configured || Boolean(inFlight) || working} onClick={publish}>
              {working ? <Spinner data-icon="inline-start" /> : <IconCloudUpload data-icon="inline-start" />}
              {pending.length === 1 ? "Publish 1 change" : `Publish ${pending.length} changes`}
            </Button>
          </>
        )}
        {inFlight ? (
          <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
            <Spinner />A publish is on its way. You can publish again once it&apos;s live.
          </p>
        ) : null}
        {message ? (
          <Alert variant="destructive">
            <AlertDescription>{message}</AlertDescription>
          </Alert>
        ) : null}
        {conflicts.length > 0 ? (
          <ul className="flex flex-col gap-4">
            {conflicts.map((conflict) => (
              <li key={`${conflict.kind}:${conflict.key}`} className={cn(ADMIN_CARD, "flex flex-col gap-3 p-4")}>
                <p className="text-sm font-medium">{draftName(conflict)}</p>
                <div className="grid gap-3 md:grid-cols-2">
                  <Version label="On the site now" text={conflict.mainText ?? "(removed)"} />
                  <Version label="Your draft" text={conflict.draftText} />
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </AdminSection>

      <AdminSection title="Recent publishes">
        {publishes.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing has been published from admin yet.</p>
        ) : (
          <ul className={ADMIN_LIST}>
            {publishes.map((item) => (
              <li key={item.id} className="flex flex-col gap-1.5 px-4 py-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium tabular-nums">{timeFormat.format(new Date(item.createdAt))}</span>
                  <Badge variant={item.status === "failed" ? "destructive" : item.status === "live" ? "secondary" : "outline"}>{PUBLISH_STATUS_LABELS[item.status]}</Badge>
                </div>
                {item.lines.length > 0 ? (
                  <p className="text-muted-foreground">
                    {item.lines.slice(0, 3).join(", ")}
                    {item.lines.length > 3 ? ` and ${item.lines.length - 3} more` : ""}
                  </p>
                ) : null}
                {item.error ? <p className="text-destructive">{item.error}</p> : null}
                {item.prUrl || item.previewUrl ? (
                  <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                    {item.prUrl ? (
                      <a href={item.prUrl} target="_blank" rel="noreferrer" className="underline-offset-4 hover:underline">
                        Pull request #{item.prNumber}
                      </a>
                    ) : null}
                    {item.previewUrl ? (
                      <a href={item.previewUrl} target="_blank" rel="noreferrer" className="underline-offset-4 hover:underline">
                        Preview
                      </a>
                    ) : null}
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </AdminSection>
    </div>
  )
}

function Version({ label, text }: { label: string; text: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      <pre className="max-h-64 overflow-auto rounded-lg bg-muted p-3 text-xs whitespace-pre-wrap">{text}</pre>
    </div>
  )
}
