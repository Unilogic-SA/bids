"use client"
import { useEffect, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription
} from "@/components/ui/dialog"
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription
} from "@/components/ui/drawer"
import { Skeleton } from "@/components/ui/skeleton"
import { useIsMobile } from "@/hooks/use-mobile"
import { prefersReducedMotion } from "@/lib/reduced-motion"

// When the phone placeholder gives way to the loaded bid (or to another
// placeholder), the next drawer carries on the same slide-in instead of
// starting again from the bottom, which read as a double jump.
let loadingSince: number | null = null

/** Milliseconds since the phone loading drawer started sliding in, or 0 when none is showing. */
export function loadingDrawerElapsed() {
  return loadingSince === null ? 0 : performance.now() - loadingSince
}

export function BidPanelLoading() {
  const mobile = useIsMobile()
  const router = useRouter()
  const pathname = usePathname()
  const search = useSearchParams()
  const [since] = useState(() => loadingSince ?? performance.now())
  const [enterElapsed] = useState(() => loadingDrawerElapsed())
  const [open, setOpen] = useState(true)
  useEffect(() => {
    if (!mobile) return
    loadingSince = since
    return () => {
      if (loadingSince === since) loadingSince = null
    }
  }, [mobile, since])
  function leave() {
    const params = new URLSearchParams(search.toString())
    params.delete("bid")
    router.replace(`${pathname}?${params}`, { scroll: false })
  }
  function change(next: boolean) {
    if (next) return
    // On phones the drawer slides away first, then the address changes.
    // With reduced motion there is no slide, so it changes at once.
    if (mobile && !prefersReducedMotion()) setOpen(false)
    else leave()
  }
  // Laid out like the loaded panel (stage, dates, pricing, to-dos, documents, files), so it
  // doesn't grow in steps when the bid arrives.
  const titleLines = (
    <div className="space-y-2" aria-hidden="true">
      <Skeleton className="h-5 w-3/4" />
      <Skeleton className="h-3.5 w-1/2" />
    </div>
  )
  const body = (
    <div aria-busy="true" className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-6">
      <div className="flex items-center justify-between" aria-hidden="true">
        <Skeleton className="h-9 w-32 max-md:h-10" />
        <Skeleton className="hidden h-(--control-sm) w-28 md:block" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2" aria-hidden="true">
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
      </div>
      {[0, 1, 2, 3].map((key) => (
        <div key={key} className="space-y-3 border-t pt-5" aria-hidden="true">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-(--control) w-full" />
        </div>
      ))}
    </div>
  )
  if (mobile)
    return (
      <Drawer
        open={open}
        onOpenChange={change}
        onAnimationEnd={(shown) => {
          if (!shown) leave()
        }}
      >
        <DrawerContent
          enterElapsed={open ? enterElapsed : 0}
          className="h-[90dvh] data-[vaul-drawer-direction=bottom]:max-h-[90dvh]"
          onOpenAutoFocus={(event) => event.preventDefault()}
        >
          <DrawerHeader className="gap-1.5 border-b px-4 pb-3 text-left">
            <DrawerTitle className="sr-only">Loading bid…</DrawerTitle>
            <DrawerDescription className="sr-only">Preparing your bid details.</DrawerDescription>
            {titleLines}
          </DrawerHeader>
          {body}
        </DrawerContent>
      </Drawer>
    )
  return (
    <Dialog open onOpenChange={change}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
        <DialogHeader className="gap-1.5 border-b px-6 py-4">
          <DialogTitle className="sr-only">Loading bid…</DialogTitle>
          <DialogDescription className="sr-only">Preparing your bid details.</DialogDescription>
          {titleLines}
        </DialogHeader>
        {body}
      </DialogContent>
    </Dialog>
  )
}
