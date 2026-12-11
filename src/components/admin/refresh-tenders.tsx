"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"

import { Button } from "@/components/ui/button"
import { refreshTendersNow } from "@/lib/admin/tender-actions"
import { refreshMessage } from "@/lib/admin/tenders-rules"

const timeFormat = new Intl.DateTimeFormat("en-ZA", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Johannesburg" })

export function RefreshTenders() {
  const router = useRouter()
  const [message, setMessage] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const outcome = await refreshTendersNow({})
            setMessage("ok" in outcome ? outcome.message : refreshMessage(outcome, (iso) => timeFormat.format(new Date(iso))))
            router.refresh()
          })
        }
      >
        {pending ? "Starting…" : "Refresh now"}
      </Button>
      {message ? (
        <p role="status" className="text-sm text-muted-foreground">
          {message}
        </p>
      ) : null}
    </div>
  )
}
