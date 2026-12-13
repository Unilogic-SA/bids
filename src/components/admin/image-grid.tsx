"use client"

import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { deleteGuideImage } from "@/lib/content/image-actions"
import type { ImageRow } from "@/lib/content/image-drafts"
import { cn } from "@/lib/utils"
import { Confirm } from "./confirm"
import { ADMIN_CARD } from "./parts"
import { useAdminAction } from "./use-admin-action"

const STATUS = { live: "Live", new: "Not published yet", removing: "Comes off with next publish" } as const

export function ImageGrid({ rows }: { rows: ImageRow[] }) {
  const { pending, run } = useAdminAction()

  const copyLink = async (src: string) => {
    try {
      await navigator.clipboard.writeText(new URL(src, window.location.origin).toString())
      toast.success("Link copied")
    } catch {
      toast.error("The link couldn't be copied.")
    }
  }

  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {rows.map(({ entry, status, publishing, preview }) => (
        <li key={entry.src} className={cn(ADMIN_CARD, "flex flex-col overflow-hidden")}>
          <div className="flex aspect-video items-center justify-center border-b bg-muted/50">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {preview ? <img src={preview} alt={entry.alt} width={entry.width} height={entry.height} loading="lazy" className="size-full object-contain" /> : <span className="text-xs text-muted-foreground">No preview</span>}
          </div>
          <div className="flex flex-1 flex-col gap-3 p-4">
            <div className="flex min-w-0 flex-col gap-1">
              <p className="text-sm font-medium">{entry.alt}</p>
              <p className="truncate text-xs text-muted-foreground" title={entry.src}>
                {entry.src.split("/").at(-1)} · {entry.width} × {entry.height}
              </p>
            </div>
            <div className="mt-auto flex flex-wrap items-center gap-2">
              <Badge variant={status === "live" ? "secondary" : "outline"} className="mr-auto">
                {publishing ? "Publishing" : STATUS[status]}
              </Badge>
              {status === "live" ? (
                <Button type="button" variant="outline" size="sm" onClick={() => void copyLink(entry.src)}>
                  Copy link
                </Button>
              ) : null}
              {status !== "removing" && !publishing ? (
                <Confirm
                  title="Delete this image?"
                  description="It comes off the site with the next publish."
                  confirm="Delete"
                  cancel="Keep it"
                  onConfirm={() => run(() => deleteGuideImage({ src: entry.src }), { done: "It comes off with the next publish" })}
                >
                  <Button type="button" variant="ghost" size="sm" disabled={pending} className="text-destructive hover:text-destructive">
                    Delete
                  </Button>
                </Confirm>
              ) : null}
            </div>
          </div>
        </li>
      ))}
    </ul>
  )
}
