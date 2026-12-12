"use client"

import { useRouter } from "next/navigation"
import { useEffect, useState, useTransition } from "react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { DraftConflict } from "@/lib/content/publish-plan"
import { PUBLISH_STATUS_LABELS, isPublishInFlight } from "@/lib/content/publish-status"
import { publishContent, refreshContentPublish } from "@/lib/content/publish-actions"
import type { PendingDraft, PublishRow } from "@/lib/content/publish"

const POLL_MS = 15_000

const timeFormat = new Intl.DateTimeFormat("en-ZA", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Africa/Johannesburg",
})

const KIND_LABELS: Record<PendingDraft["kind"], string> = { copy: "Copy", guide: "Guide", image: "Image" }

export function ContentPublishPanel({ configured, pending, publishes }: { configured: boolean; pending: PendingDraft[]; publishes: PublishRow[] }) {
  const router = useRouter()
  const [message, setMessage] = useState("")
  const [conflicts, setConflicts] = useState<DraftConflict[]>([])
  const [pending_, startTransition] = useTransition()
  const inFlight = publishes.find((publish) => isPublishInFlight(publish.status))

  // While a publish is on its way, check GitHub every 15 seconds.
  useEffect(() => {
    if (!inFlight) return
    let cancelled = false
    const tick = async () => {
      const result = await refreshContentPublish({ publishId: inFlight.id })
      if (cancelled) return
      if (result && "ok" in result && result.ok === false) {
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

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3" aria-labelledby="pending-heading">
        <h3 id="pending-heading" className="font-heading text-base font-medium">
          Waiting to publish
        </h3>
        {pending.length === 0 ? (
          <p className="text-sm text-muted-foreground">No saved changes. Edit copy or a guide, save it, and it shows here.</p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {pending.map((draft) => (
              <li key={`${draft.kind}:${draft.key}`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <span className="min-w-0 truncate">
                  <span className="text-muted-foreground">{KIND_LABELS[draft.kind]}: </span>
                  {draft.key}
                </span>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{timeFormat.format(new Date(draft.updatedAt))}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            disabled={!configured || pending.length === 0 || Boolean(inFlight) || pending_}
            onClick={() => {
              setMessage("")
              setConflicts([])
              startTransition(async () => {
                const result = await publishContent({})
                if (!result.ok) {
                  setMessage(result.message)
                  if ("conflicts" in result && result.conflicts) setConflicts(result.conflicts)
                  return
                }
                router.refresh()
              })
            }}
          >
            {pending_ ? "Publishing…" : "Publish"}
          </Button>
          {inFlight ? <p className="text-sm text-muted-foreground">A publish is on its way. You can publish again once it&apos;s live.</p> : null}
        </div>
        {message ? (
          <p role="alert" className="text-sm text-destructive">
            {message}
          </p>
        ) : null}
        {conflicts.length > 0 ? (
          <ul className="flex flex-col gap-4">
            {conflicts.map((conflict) => (
              <li key={`${conflict.kind}:${conflict.key}`} className="flex flex-col gap-2 rounded-lg border p-4">
                <p className="text-sm font-medium">
                  {KIND_LABELS[conflict.kind]}: {conflict.key}
                </p>
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="flex flex-col gap-1">
                    <span className="text-xs text-muted-foreground">On the site now</span>
                    <pre className="max-h-64 overflow-auto rounded-md bg-muted p-3 text-xs whitespace-pre-wrap">{conflict.mainText ?? "(removed)"}</pre>
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-xs text-muted-foreground">Your draft</span>
                    <pre className="max-h-64 overflow-auto rounded-md bg-muted p-3 text-xs whitespace-pre-wrap">{conflict.draftText}</pre>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="history-heading">
        <h3 id="history-heading" className="font-heading text-base font-medium">
          Recent publishes
        </h3>
        {publishes.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing has been published from admin yet.</p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {publishes.map((publish) => (
              <li key={publish.id} className="flex flex-col gap-2 px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm tabular-nums">{timeFormat.format(new Date(publish.createdAt))}</span>
                  <Badge variant={publish.status === "failed" ? "destructive" : publish.status === "live" ? "secondary" : "outline"}>
                    {PUBLISH_STATUS_LABELS[publish.status]}
                  </Badge>
                </div>
                {publish.lines.length > 0 ? (
                  <p className="text-sm text-muted-foreground">
                    {publish.lines.slice(0, 3).join(", ")}
                    {publish.lines.length > 3 ? ` and ${publish.lines.length - 3} more` : ""}
                  </p>
                ) : null}
                {publish.error ? <p className="text-sm text-destructive">{publish.error}</p> : null}
                <div className="flex flex-wrap gap-4 text-sm">
                  {publish.prUrl ? (
                    <a href={publish.prUrl} target="_blank" rel="noreferrer" className="underline-offset-4 hover:underline">
                      Pull request #{publish.prNumber}
                    </a>
                  ) : null}
                  {publish.previewUrl ? (
                    <a href={publish.previewUrl} target="_blank" rel="noreferrer" className="underline-offset-4 hover:underline">
                      Preview
                    </a>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
