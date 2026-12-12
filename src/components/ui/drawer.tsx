"use client"

import * as React from "react"
import { cn } from "cn"
import { Drawer as DrawerPrimitive } from "vaul"

import { ignoreToastInteraction } from "@/lib/toast-layer"

/**
 * Vaul's own keyboard handling stays off (`repositionInputs`). It focuses fields
 * for the browser on iOS, which sometimes left the keyboard closed, and on
 * Android it froze the drawer at its keyboard-sized height. `KeyboardInset`
 * keeps every phone sheet above the keyboard instead.
 */
function Drawer({
  repositionInputs = false,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Root>) {
  return <DrawerPrimitive.Root data-slot="drawer" repositionInputs={repositionInputs} {...props} />
}

// While a field is being typed in, dragging on it moves the cursor, not the drawer.
const holdDrawer = (event: React.FocusEvent) => {
  if (event.target.matches("input, textarea")) event.target.setAttribute("data-vaul-no-drag", "")
}
const releaseDrawer = (event: React.FocusEvent) => event.target.removeAttribute("data-vaul-no-drag")

function DrawerTrigger({
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Trigger>) {
  return <DrawerPrimitive.Trigger data-slot="drawer-trigger" {...props} />
}

function DrawerPortal({
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Portal>) {
  return <DrawerPrimitive.Portal data-slot="drawer-portal" {...props} />
}

function DrawerClose({
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Close>) {
  return <DrawerPrimitive.Close data-slot="drawer-close" {...props} />
}

function DrawerOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Overlay>) {
  return (
    <DrawerPrimitive.Overlay
      data-slot="drawer-overlay"
      className={cn(
        // Vaul fades the overlay in step with the sheet and dims it while
        // dragging, so it carries no animation or blur of its own: a second
        // fade fights vaul's, and blur makes every drag frame repaint the page.
        "fixed inset-0 z-50 bg-black/10",
        className
      )}
      {...props}
    />
  )
}

function DrawerContent({
  className,
  children,
  onInteractOutside,
  enterElapsed = 0,
  style,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Content> & {
  /**
   * Milliseconds of the slide-in already played by a drawer this one
   * replaces, such as a loading placeholder. The slide carries on from there
   * instead of starting again from the bottom. Pass 0 once closing.
   */
  enterElapsed?: number
}) {
  const carryOn = enterElapsed > 0 ? { animationDelay: `-${Math.round(enterElapsed)}ms` } : undefined
  return (
    <DrawerPortal data-slot="drawer-portal">
      <DrawerOverlay style={carryOn} />
      <DrawerPrimitive.Content
        data-slot="drawer-content"
        style={carryOn ? { ...style, ...carryOn } : style}
        className={cn(
          "group/drawer-content fixed z-50 flex h-auto flex-col bg-popover text-sm text-popover-foreground data-[vaul-drawer-direction=bottom]:inset-x-0 data-[vaul-drawer-direction=bottom]:bottom-0 data-[vaul-drawer-direction=bottom]:mt-24 data-[vaul-drawer-direction=bottom]:max-h-[80dvh] data-[vaul-drawer-direction=bottom]:rounded-t-xl data-[vaul-drawer-direction=bottom]:border-t data-[vaul-drawer-direction=left]:inset-y-0 data-[vaul-drawer-direction=left]:left-0 data-[vaul-drawer-direction=left]:w-3/4 data-[vaul-drawer-direction=left]:rounded-r-xl data-[vaul-drawer-direction=left]:border-r data-[vaul-drawer-direction=right]:inset-y-0 data-[vaul-drawer-direction=right]:right-0 data-[vaul-drawer-direction=right]:w-3/4 data-[vaul-drawer-direction=right]:rounded-l-xl data-[vaul-drawer-direction=right]:border-l data-[vaul-drawer-direction=top]:inset-x-0 data-[vaul-drawer-direction=top]:top-0 data-[vaul-drawer-direction=top]:mb-24 data-[vaul-drawer-direction=top]:max-h-[80vh] data-[vaul-drawer-direction=top]:rounded-b-xl data-[vaul-drawer-direction=top]:border-b data-[vaul-drawer-direction=left]:sm:max-w-sm data-[vaul-drawer-direction=right]:sm:max-w-sm",
          className
        )}
        onInteractOutside={(event) => {
          ignoreToastInteraction(event)
          onInteractOutside?.(event)
        }}
        onFocusCapture={holdDrawer}
        onBlurCapture={releaseDrawer}
        {...props}
      >
        <div aria-hidden className="mx-auto mt-4 hidden h-1 w-[100px] shrink-0 rounded-full bg-muted group-data-[vaul-drawer-direction=bottom]/drawer-content:block" />
        {children}
      </DrawerPrimitive.Content>
    </DrawerPortal>
  )
}

function DrawerHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="drawer-header"
      className={cn(
        "flex flex-col gap-0.5 p-4 group-data-[vaul-drawer-direction=bottom]/drawer-content:text-center group-data-[vaul-drawer-direction=top]/drawer-content:text-center md:gap-0.5 md:text-left",
        className
      )}
      {...props}
    />
  )
}

function DrawerFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="drawer-footer"
      className={cn("mt-auto flex flex-col gap-2 p-4", className)}
      {...props}
    />
  )
}

function DrawerTitle({
  className,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Title>) {
  return (
    <DrawerPrimitive.Title
      data-slot="drawer-title"
      className={cn(
        "font-heading text-base font-medium text-foreground",
        className
      )}
      {...props}
    />
  )
}

function DrawerDescription({
  className,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Description>) {
  return (
    <DrawerPrimitive.Description
      data-slot="drawer-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Drawer,
  DrawerPortal,
  DrawerOverlay,
  DrawerTrigger,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerFooter,
  DrawerTitle,
  DrawerDescription,
}
