"use client"

import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { renamePerson, restorePerson, suspendPerson } from "@/lib/admin/people-actions"
import { cn } from "@/lib/utils"
import { ADMIN_CARD, AdminSection } from "./parts"
import { useAdminAction } from "./use-admin-action"

export function PersonActions({ userId, displayName, suspended, cantSuspend }: { userId: string; displayName: string; suspended: boolean; cantSuspend: string | null }) {
  const [name, setName] = useState(displayName)
  const [reason, setReason] = useState("")
  const [open, setOpen] = useState(false)
  const { pending, run } = useAdminAction()

  return (
    <AdminSection title="Manage">
      <div className={cn(ADMIN_CARD, "flex flex-col gap-5 p-4")}>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            run(() => renamePerson({ userId, displayName: name }), { done: "Name saved" })
          }}
        >
          <Field>
            <FieldLabel htmlFor="person-name">Display name</FieldLabel>
            <div className="flex gap-2">
              <Input id="person-name" value={name} maxLength={100} autoComplete="off" onChange={(event) => setName(event.target.value)} className="min-w-0 flex-1" />
              <Button type="submit" variant="outline" disabled={pending || name.trim() === displayName}>
                Save
              </Button>
            </div>
          </Field>
        </form>

        {suspended ? (
          <Button type="button" className="self-start" disabled={pending} onClick={() => run(() => restorePerson({ userId }), { done: "Account restored. They can sign in again." })}>
            {pending ? <Spinner data-icon="inline-start" /> : null}
            Restore account
          </Button>
        ) : cantSuspend ? (
          <p className="text-xs text-muted-foreground">{cantSuspend}</p>
        ) : (
          <Dialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
            <DialogTrigger asChild>
              <Button type="button" variant="destructive" className="self-start">
                Suspend account
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <form
                className="contents"
                onSubmit={(event) => {
                  event.preventDefault()
                  run(() => suspendPerson({ userId, reason }), {
                    done: "Account suspended",
                    onDone: () => {
                      setOpen(false)
                      setReason("")
                    },
                  })
                }}
              >
                <DialogHeader>
                  <DialogTitle>Suspend this account?</DialogTitle>
                  <DialogDescription>They can&apos;t sign in, and are signed out within the hour. Their workspaces and bids stay as they are. You can restore the account later.</DialogDescription>
                </DialogHeader>
                <Field>
                  <FieldLabel htmlFor="suspend-reason">Reason</FieldLabel>
                  <Textarea id="suspend-reason" value={reason} maxLength={500} rows={3} required placeholder="Only shown in admin" onChange={(event) => setReason(event.target.value)} />
                </Field>
                <DialogFooter>
                  <Button type="button" variant="outline" disabled={pending} onClick={() => setOpen(false)}>
                    Keep account
                  </Button>
                  <Button type="submit" variant="destructive" disabled={pending || reason.trim() === ""}>
                    {pending ? <Spinner data-icon="inline-start" /> : null}
                    Suspend
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>
    </AdminSection>
  )
}
