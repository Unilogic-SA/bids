"use client"

import { useEffect, useState } from "react"
import Link from "next/link"

import { useAccount } from "@/components/account/account-provider"
import { Badge } from "@/components/ui/badge"
import { listMyServiceRequests, type MyServiceRequest } from "@/lib/services/actions"
import { findService, servicePath } from "@/lib/services/catalogue"

const STATUS: Record<string, { label: string; tone: "secondary" | "outline" | "default" }> = {
  new: { label: "Received", tone: "secondary" },
  contacted: { label: "We've been in touch", tone: "secondary" },
  in_progress: { label: "In progress", tone: "secondary" },
  waiting_on_customer: { label: "Waiting on you", tone: "default" },
  done: { label: "Done", tone: "outline" },
  closed: { label: "Closed", tone: "outline" },
}

const day = new Intl.DateTimeFormat("en-ZA", { timeZone: "Africa/Johannesburg", day: "numeric", month: "short", year: "numeric" })

/** Signed-in customers see their own requests above the services; nothing shows for anyone else. */
export function MyServiceRequests() {
  const { account } = useAccount()
  const userId = account.status === "signed-in" ? account.user.id : null
  const [loaded, setLoaded] = useState<{ userId: string; requests: MyServiceRequest[] } | null>(null)

  useEffect(() => {
    if (!userId) return
    let live = true
    listMyServiceRequests().then((requests) => {
      if (live) setLoaded({ userId, requests })
    })
    return () => {
      live = false
    }
  }, [userId])

  const requests = loaded && loaded.userId === userId ? loaded.requests : []
  if (!userId || !requests.length) return null

  return (
    <section aria-labelledby="my-requests-heading" className="mb-6 max-w-3xl rounded-xl bg-card p-4 ring-1 ring-foreground/10">
      <h2 id="my-requests-heading" className="text-sm font-semibold">
        Your requests
      </h2>
      <ul className="mt-2 divide-y">
        {requests.map((request) => {
          const service = findService(request.slug)
          const status = STATUS[request.status] ?? { label: request.status, tone: "secondary" as const }
          return (
            <li key={request.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2 text-sm">
              <div className="min-w-0">
                {service ? (
                  <Link href={servicePath(service.slug)} className="font-medium underline-offset-4 hover:underline">
                    {service.name}
                  </Link>
                ) : (
                  <span className="font-medium">{request.slug}</span>
                )}
                <span className="ml-2 text-xs text-muted-foreground tabular-nums">{day.format(new Date(request.createdAt))}</span>
              </div>
              <Badge variant={status.tone}>{status.label}</Badge>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
