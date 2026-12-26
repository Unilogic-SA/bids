"use client"

import * as React from "react"
import { cn } from "cn"
import { ignoreToastInteraction } from "@/lib/toast-layer"
import { Dialog as DialogPrimitive } from "radix-ui"

import { Button } from "@/components/ui/button"
import { IconX } from "@tabler/icons-react"

function Dialog({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />
}

function DialogTrigger({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogPortal({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />
}

function DialogClose({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn(
        "fixed inset-0 isolate z-50 bg-black/10 duration-100 supports-backdrop-filter:backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0",
        className
      )}
      {...props}
    />
  )
}

// Below 640px: pinned to the bottom edge, full width, rounded top corners,
// lifted above the iOS keyboard, scrolls inside when taller than the screen,
// and slides up instead of zooming, on the same 0.5s iOS sheet curve as the
// vaul drawers, so every phone sheet moves alike.
const SHEET_MOTION = "max-sm:duration-500 max-sm:ease-[cubic-bezier(0.32,0.72,0,1)]"
const PHONE_SHEET =
  "max-sm:top-auto max-sm:bottom-[var(--keyboard-inset,0px)] max-sm:left-0 max-sm:max-h-[calc(100dvh-var(--keyboard-height,0px)-2rem)] max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:overflow-y-auto max-sm:overscroll-contain max-sm:rounded-none max-sm:rounded-t-xl max-sm:pb-[max(1rem,env(safe-area-inset-bottom))] max-sm:data-open:fade-in-100 max-sm:data-open:zoom-in-100 max-sm:data-open:slide-in-from-bottom max-sm:data-closed:fade-out-100 max-sm:data-closed:zoom-out-100 max-sm:data-closed:slide-out-to-bottom"

/**
 * The phone sheet's drag handle, as on the vaul drawers: pull it down to close.
 * It closes through Radix's own Close, so a dialog that guards closing (while
 * saving, say) still decides; then the sheet slides back.
 */
function SheetHandle() {
  const start = React.useRef<number | null>(null)
  const close = React.useRef<HTMLButtonElement>(null)
  const move = (event: React.PointerEvent<HTMLDivElement>, end: boolean) => {
    const sheet = event.currentTarget.parentElement
    if (start.current === null || !sheet) return
    const pulled = Math.max(0, event.clientY - start.current)
    sheet.style.translate = end || !pulled ? "" : `0 ${pulled}px`
    if (!end) return
    start.current = null
    if (event.type === "pointerup" && pulled > 60) close.current?.click()
  }
  return (
    <div
      aria-hidden="true"
      data-slot="dialog-handle"
      className="relative mx-auto h-1 w-[100px] touch-none rounded-full bg-muted after:absolute after:-inset-x-8 after:-inset-y-3 after:content-[''] sm:hidden"
      onPointerDown={(event) => {
        start.current = event.clientY
        event.currentTarget.setPointerCapture(event.pointerId)
      }}
      onPointerMove={(event) => move(event, false)}
      onPointerUp={(event) => move(event, true)}
      onPointerCancel={(event) => move(event, true)}
    >
      <DialogPrimitive.Close ref={close} tabIndex={-1} className="hidden" />
    </div>
  )
}

function DialogContent({
  className,
  children,
  showCloseButton = true,
  phoneSheet = true,
  onInteractOutside,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  showCloseButton?: boolean
  /**
   * On phones the dialog rises from the bottom edge like a native sheet and
   * sits above the keyboard. Turn off for dialogs that set their own phone
   * layout, such as full-screen views.
   */
  phoneSheet?: boolean
}) {
  return (
    <DialogPortal>
      <DialogOverlay className={phoneSheet ? SHEET_MOTION : undefined} />
      {/* Centred in the space the keyboard leaves (keyboard-inset.tsx), and scrolls
          inside when taller. The motion is an animation; the transition is off, or
          the dialog would glide behind the keyboard. */}
      <DialogPrimitive.Content
        data-slot="dialog-content"
        className={cn(
          "fixed top-[calc(50%+var(--keyboard-height,0px)/2-var(--keyboard-inset,0px))] left-1/2 z-50 grid max-h-[calc(100dvh-var(--keyboard-height,0px)-1rem)] w-full max-w-[calc(100%-2rem)] overflow-y-auto transition-none -translate-x-1/2 -translate-y-1/2 gap-4 rounded-xl bg-popover p-4 text-sm text-popover-foreground ring-1 ring-border duration-100 outline-none sm:max-w-sm data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
          phoneSheet && PHONE_SHEET,
          phoneSheet && SHEET_MOTION,
          className
        )}
        onInteractOutside={(event) => {
          ignoreToastInteraction(event)
          onInteractOutside?.(event)
        }}
        {...props}
      >
        {phoneSheet ? <SheetHandle /> : null}
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close data-slot="dialog-close" asChild>
            <Button
              variant="ghost"
              className={cn("absolute top-2 right-2", phoneSheet && "max-sm:top-7")}
              size="icon-sm"
            >
              <IconX
              />
              <span className="sr-only">Close</span>
            </Button>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPortal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-2", className)}
      {...props}
    />
  )
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "-mx-4 -mb-4 flex flex-col-reverse gap-2 rounded-b-xl border-t bg-muted/50 p-4 sm:flex-row sm:flex-wrap sm:justify-end",
        className
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close asChild>
          <Button variant="outline">Close</Button>
        </DialogPrimitive.Close>
      )}
    </div>
  )
}

function DialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn(
        "font-heading text-base leading-none font-medium",
        className
      )}
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn(
        "text-sm text-muted-foreground *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground",
        className
      )}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
}
