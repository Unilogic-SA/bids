"use client"

import type { ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"

/** Asks before a destructive change, matching the delete-quote confirmation. */
export function ConfirmDialog({
  open,
  title,
  description,
  confirm,
  cancel = "Cancel",
  pending,
  error,
  onConfirm,
  onCancel,
}: {
  open: boolean
  title: string
  description: ReactNode
  confirm: string
  cancel?: string
  pending?: boolean
  error?: string
  onConfirm: () => void
  onCancel: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && !pending && onCancel()}>
      <DialogContent showCloseButton={false} className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-base font-semibold wrap-anywhere">{title}</DialogTitle>
          <DialogDescription className="text-sm leading-6 wrap-anywhere">{description}</DialogDescription>
        </DialogHeader>
        {error ? (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        ) : null}
        <DialogFooter>
          <Button variant="outline" className="h-10 md:h-8" disabled={pending} onClick={onCancel}>
            {cancel}
          </Button>
          <Button variant="destructive" className="h-10 md:h-8" disabled={pending} onClick={onConfirm}>
            {pending ? <Spinner /> : null}
            {confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
