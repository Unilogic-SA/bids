"use client"

import { useRouter } from "next/navigation"
import { useTransition } from "react"
import { IconRefresh } from "@tabler/icons-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { refreshTendersNow } from "@/lib/admin/tender-actions"
import { refreshMessage } from "@/lib/admin/tenders-rules"

const timeFormat = new Intl.DateTimeFormat("en-ZA", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Johannesburg" })

export function RefreshTenders() {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  return (
    <Button
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const outcome = await refreshTendersNow({}).catch(() => null)
          if (!outcome) return void toast.error("The refresh didn't start. Check your connection and try again.")
          if ("ok" in outcome) return void toast.error(outcome.message)
          const message = refreshMessage(outcome, (iso) => timeFormat.format(new Date(iso)))
          if (outcome.started) toast.success(message)
          else toast.info(message)
          router.refresh()
        })
      }
    >
      {pending ? <Spinner data-icon="inline-start" /> : <IconRefresh data-icon="inline-start" />}
      Refresh tenders
    </Button>
  )
}
