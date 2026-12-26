"use client"

import { useState } from "react"
import { IconDots, IconPencil, IconTrash } from "@tabler/icons-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import type { ChangeResult } from "./use-service-thread"

export type MessageActions = {
  edit: (messageId: string, body: string) => Promise<ChangeResult>
  remove: (messageId: string) => Promise<ChangeResult>
}

/** The small menu by a message, for the team only. */
export function MessageMenu({ canEdit, onEdit, onDelete, mine }: { canEdit: boolean; onEdit: () => void; onDelete: () => Promise<ChangeResult>; mine: boolean }) {
  const [asking, setAsking] = useState(false)
  const [deleting, setDeleting] = useState(false)
  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label="Message options"
            className="shrink-0 self-center text-muted-foreground opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100 pointer-coarse:opacity-100"
          >
            <IconDots />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align={mine ? "end" : "start"} className="w-36">
          {canEdit ? (
            <DropdownMenuItem onSelect={onEdit}>
              <IconPencil />
              Edit
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem variant="destructive" onSelect={() => setAsking(true)}>
            <IconTrash />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={asking} onOpenChange={(open) => !deleting && setAsking(open)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete this message?</DialogTitle>
            <DialogDescription>It goes from the conversation for you and the customer, with any files on it. This cannot be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={deleting}>
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="button"
              variant="destructive"
              disabled={deleting}
              onClick={async () => {
                setDeleting(true)
                const result = await onDelete()
                setDeleting(false)
                if (!result.ok) return void toast.error(result.message)
                setAsking(false)
              }}
            >
              {deleting ? <Spinner data-icon="inline-start" /> : null}
              Delete message
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

/** Changes a message in place. Enter saves with a keyboard, Escape leaves it as it was. */
export function MessageEditor({ body, onSave, onDone, className }: { body: string; onSave: (body: string) => Promise<ChangeResult>; onDone: () => void; className?: string }) {
  const [text, setText] = useState(body)
  const [saving, setSaving] = useState(false)

  async function save() {
    if (saving) return
    if (text.trim() === body.trim()) return onDone()
    setSaving(true)
    const result = await onSave(text)
    setSaving(false)
    if (!result.ok) return void toast.error(result.message)
    onDone()
  }

  return (
    <form
      className={cn("flex w-full max-w-[85%] flex-col gap-2 sm:max-w-[80%]", className)}
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <Textarea
        autoFocus
        value={text}
        maxLength={4000}
        aria-label="Edit message"
        className="max-h-60 min-h-20 bg-card"
        onFocus={(event) => event.currentTarget.setSelectionRange(text.length, text.length)}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") return onDone()
          if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return
          if (window.matchMedia("(pointer: coarse)").matches && !event.metaKey && !event.ctrlKey) return
          event.preventDefault()
          void save()
        }}
      />
      <div className="flex justify-end gap-1.5">
        <Button type="button" variant="outline" size="sm" disabled={saving} onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={saving}>
          {saving ? <Spinner data-icon="inline-start" /> : null}
          Save
        </Button>
      </div>
    </form>
  )
}
