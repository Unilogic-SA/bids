"use client"

import { useState } from "react"
import { IconChevronDown } from "@tabler/icons-react"
import { toast } from "sonner"

import { ServiceStatusBadge } from "@/components/service-space/status-badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Spinner } from "@/components/ui/spinner"
import { setServiceStatus } from "@/lib/services/admin-actions"
import { SERVICE_STATUSES, statusLabel, type ServiceStatus } from "@/lib/services/status"

/** Where the request stands, and the menu to move it on. The customer sees each change. */
export function RequestStatus({ requestId, status, customer, onChanged }: { requestId: string; status: string; customer: string; onChanged: (status: ServiceStatus) => Promise<unknown> | void }) {
  const [saving, setSaving] = useState(false)
  const [asking, setAsking] = useState(false)

  async function save(next: ServiceStatus) {
    setSaving(true)
    const result = await setServiceStatus({ requestId, status: next }).catch(() => ({ ok: false as const, message: "The change could not be saved. Please try again." }))
    if (result.ok) await onChanged(next)
    else toast.error(result.message)
    setSaving(false)
    setAsking(false)
  }

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild disabled={saving}>
          <button
            type="button"
            aria-label={`Status: ${statusLabel(status, "team")}. Change it`}
            className="relative inline-flex items-center gap-1 rounded-md outline-none after:absolute after:-inset-2 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60"
          >
            <ServiceStatusBadge status={status} side="team" />
            {saving ? <Spinner className="size-3.5" /> : <IconChevronDown aria-hidden="true" className="size-3.5 text-muted-foreground" />}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" collisionPadding={16} className="w-64">
          <DropdownMenuLabel>The customer sees this change.</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={status}
            onValueChange={(next) => {
              if (next === status) return
              if (next === "done") setAsking(true)
              else void save(next as ServiceStatus)
            }}
          >
            {SERVICE_STATUSES.map((value) => (
              <DropdownMenuRadioItem key={value} value={value} className="min-h-8 pointer-coarse:min-h-11">
                <span className="flex flex-col">
                  {statusLabel(value, "team")}
                  {statusLabel(value, "team") !== statusLabel(value, "customer") ? (
                    <span className="text-xs text-muted-foreground">They see &ldquo;{statusLabel(value, "customer")}&rdquo;</span>
                  ) : null}
                </span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={asking} onOpenChange={(open) => !saving && setAsking(open)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Mark this request as done?</DialogTitle>
            <DialogDescription>{customer} gets an email that the work is finished. You can still message each other here.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={saving} onClick={() => setAsking(false)}>
              Not yet
            </Button>
            <Button type="button" disabled={saving} onClick={() => void save("done")}>
              {saving ? <Spinner data-icon="inline-start" /> : null}
              Mark as done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
