"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { deleteGuideImage } from "@/lib/content/image-actions"
import type { ImageRow } from "@/lib/content/image-drafts"

const STATUS = { live: "Live", new: "Not published yet", removing: "Comes off with next publish" } as const

export function ImageGrid({ rows }: { rows: ImageRow[] }) {
  const router = useRouter()
  const [message, setMessage] = useState<Record<string, string>>({})
  const [pending, startTransition] = useTransition()

  const copyLink = (src: string) => {
    void navigator.clipboard?.writeText(new URL(src, window.location.origin).toString())
    setMessage((current) => ({ ...current, [src]: "Link copied." }))
  }

  const remove = (src: string) =>
    startTransition(async () => {
      const result = await deleteGuideImage({ src })
      setMessage((current) => ({ ...current, [src]: result.ok ? "It comes off with the next publish." : result.message }))
      if (result.ok) router.refresh()
    })

  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {rows.map(({ entry, status, publishing, preview }) => (
        <li key={entry.src} className="flex flex-col gap-2 rounded-lg border p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {preview ? <img src={preview} alt={entry.alt} width={entry.width} height={entry.height} loading="lazy" className="h-auto w-full rounded-md border" /> : null}
          <p className="text-sm">{entry.alt}</p>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <Badge variant={status === "live" ? "secondary" : "outline"}>{publishing ? "Publishing" : STATUS[status]}</Badge>
            <span>
              {entry.width} × {entry.height}
            </span>
          </div>
          <p className="break-all text-xs text-muted-foreground">{entry.src}</p>
          <div className="flex flex-wrap gap-2">
            {status === "live" ? (
              <Button type="button" onClick={() => copyLink(entry.src)}>
                Copy link
              </Button>
            ) : null}
            {status !== "removing" && !publishing ? (
              <Button type="button" variant="destructive" disabled={pending} onClick={() => remove(entry.src)}>
                Delete
              </Button>
            ) : null}
          </div>
          {message[entry.src] ? (
            <p role="status" className="text-xs text-muted-foreground">
              {message[entry.src]}
            </p>
          ) : null}
        </li>
      ))}
    </ul>
  )
}
