"use client"

import { useEffect, type ReactNode } from "react"

/** The editor's actions, always in reach at the bottom of the screen. `status` says where the changes stand. */
export function SaveBar({ status, children }: { status: ReactNode; children: ReactNode }) {
  return (
    <div
      data-bottom-bar="always"
      className="sticky bottom-0 z-20 -mx-4 mt-auto -mb-6 flex flex-col gap-2.5 border-t bg-card/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:flex-row sm:items-center sm:justify-between md:-mx-6 md:px-6 short:flex-row short:items-center short:justify-between short:py-2 keyboard:static"
    >
      <div role="status" className="min-w-0 text-xs text-muted-foreground">
        {status}
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2 max-sm:*:flex-1">{children}</div>
    </div>
  )
}

/** Asks before closing the tab while something isn't saved. */
export function useWarnUnsaved(unsaved: boolean) {
  useEffect(() => {
    if (!unsaved) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [unsaved])
}
