import Link from "next/link"
import { IconAlertTriangle, IconInfoCircle, IconSparkles, IconX, type Icon } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import type { Notice, NoticeKind } from "@/lib/notice/notice"
import { cn } from "@/lib/utils"

const LOOK: Record<NoticeKind, { icon: Icon; bar: string; glyph: string }> = {
  outage: { icon: IconAlertTriangle, bar: "bg-warning-subtle", glyph: "text-warning" },
  update: { icon: IconInfoCircle, bar: "bg-info-subtle", glyph: "text-info" },
  special: { icon: IconSparkles, bar: "bg-primary/10 dark:bg-primary/30", glyph: "text-primary" },
}
const LINK = "font-medium whitespace-nowrap underline underline-offset-4 outline-none focus-visible:rounded-sm focus-visible:ring-3 focus-visible:ring-ring/50"

/** One line across the top of the page. Admin previews it with the same component. */
export function NoticeBar({ notice, onClose, className }: { notice: Pick<Notice, "kind" | "message" | "link">; onClose?: () => void; className?: string }) {
  const { icon: Glyph, bar, glyph } = LOOK[notice.kind]
  return (
    <div className={cn("flex items-start gap-2 border-b py-1.5 pr-2 pl-4 text-sm text-foreground", bar, className)}>
      <div className="flex min-w-0 flex-1 items-start gap-2 py-1 md:justify-center">
        <Glyph aria-hidden="true" className={cn("mt-0.5 size-4 shrink-0", glyph)} />
        <p className="min-w-0 leading-5 wrap-anywhere">
          {notice.message}
          {notice.link ? (
            <>
              {" "}
              {notice.link.startsWith("/") ? (
                <Link href={notice.link} className={LINK}>
                  Find out more
                </Link>
              ) : (
                <a href={notice.link} target="_blank" rel="noopener noreferrer" className={LINK}>
                  Find out more
                </a>
              )}
            </>
          ) : null}
        </p>
      </div>
      {onClose ? (
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Close notice" className="shrink-0 hover:bg-foreground/10 pointer-coarse:size-9 pointer-coarse:-my-1" onClick={onClose}>
          <IconX />
        </Button>
      ) : null}
    </div>
  )
}
