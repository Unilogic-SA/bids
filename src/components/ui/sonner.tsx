"use client"

import { Toaster as Sonner, type ToasterProps } from "sonner"
import { IconCircleCheck, IconInfoCircle, IconAlertTriangle, IconAlertOctagon, IconLoader } from "@tabler/icons-react"
import { useIsMobile } from "@/hooks/use-mobile"

/**
 * The one app-wide toaster, mounted in the root layout. Toasts sit bottom
 * right on desktop and top centre on phones, above any page bottom bar.
 * Colours come from the theme tokens, so light and dark follow the `.dark`
 * class; the action button uses the brand primary.
 */
const Toaster = ({ ...props }: ToasterProps) => {
  const isMobile = useIsMobile()

  return (
    <Sonner
      className="toaster group pointer-events-auto"
      position={isMobile ? "top-center" : "bottom-right"}
      // A page with a bottom bar sets --toast-lift (see globals.css), so toasts sit above it.
      offset={{ bottom: "calc(24px + var(--toast-lift, 0px))" }}
      duration={5000}
      icons={{
        success: (
          <IconCircleCheck className="size-4 text-success" />
        ),
        info: (
          <IconInfoCircle className="size-4 text-primary" />
        ),
        warning: (
          <IconAlertTriangle className="size-4 text-warning" />
        ),
        error: (
          <IconAlertOctagon className="size-4 text-destructive" />
        ),
        loading: (
          <IconLoader className="size-4 animate-spin text-muted-foreground" />
        ),
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "cn-toast gap-2.5! rounded-xl! border-border! bg-card! text-sm! shadow-md!",
          title: "font-medium leading-5",
          description: "text-muted-foreground! leading-5",
          actionButton:
            "h-(--control-sm)! rounded-[min(var(--radius-md),12px)]! bg-primary! px-2! text-[0.8rem]! font-medium! text-primary-foreground! hover:bg-primary-hover!",
          cancelButton: "h-(--control-sm)! rounded-[min(var(--radius-md),12px)]! border! border-border! bg-card! px-2! text-[0.8rem]! text-foreground! hover:bg-muted!",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
