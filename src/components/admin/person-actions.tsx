"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { renamePerson, restorePerson, suspendPerson } from "@/lib/admin/people-actions"

export function PersonActions({ userId, displayName, suspended, cantSuspend }: { userId: string; displayName: string; suspended: boolean; cantSuspend: string | null }) {
  const router = useRouter()
  const [name, setName] = useState(displayName)
  const [reason, setReason] = useState("")
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const run = (work: () => Promise<{ ok: boolean; message?: string }>, done: string) =>
    startTransition(async () => {
      const result = await work()
      setMessage(result.ok ? done : (result.message ?? "That didn't work. Please try again."))
      if (result.ok) {
        setOpen(false)
        setReason("")
        router.refresh()
      }
    })

  return (
    <section className="flex flex-col gap-4">
      <form
        className="flex max-w-xl flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          run(() => renamePerson({ userId, displayName: name }), "Name saved.")
        }}
      >
        <Label htmlFor="person-name">Display name</Label>
        <div className="flex flex-wrap gap-2">
          <Input id="person-name" value={name} maxLength={100} onChange={(event) => setName(event.target.value)} className="min-w-0 flex-1" />
          <Button type="submit" disabled={pending || name.trim() === displayName}>
            Save name
          </Button>
        </div>
      </form>

      <div className="flex flex-col gap-2">
        {suspended ? (
          <div>
            <Button type="button" disabled={pending} onClick={() => run(() => restorePerson({ userId }), "Account restored. They can sign in again.")}>
              Restore account
            </Button>
          </div>
        ) : cantSuspend ? (
          <p className="text-sm text-muted-foreground">{cantSuspend}</p>
        ) : (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button type="button" variant="outline" className="w-fit text-destructive hover:text-destructive">
                Suspend account
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Suspend this account?</DialogTitle>
                <DialogDescription>They won&apos;t be able to sign in, and are signed out within the hour. Their workspaces and bids stay as they are. You can restore the account later.</DialogDescription>
              </DialogHeader>
              <form
                className="flex flex-col gap-2"
                onSubmit={(event) => {
                  event.preventDefault()
                  run(() => suspendPerson({ userId, reason }), "Account suspended.")
                }}
              >
                <Label htmlFor="suspend-reason">Reason</Label>
                <Textarea id="suspend-reason" value={reason} maxLength={500} required onChange={(event) => setReason(event.target.value)} />
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                    Keep account
                  </Button>
                  <Button type="submit" variant="destructive" disabled={pending || reason.trim() === ""}>
                    Suspend
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {message ? (
        <p role="status" className="text-sm text-muted-foreground">
          {message}
        </p>
      ) : null}
    </section>
  )
}
