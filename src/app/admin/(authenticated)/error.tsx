"use client"

import { useEffect } from "react"
import { IconAlertTriangle } from "@tabler/icons-react"

import { AdminEmpty, AdminPage } from "@/components/admin/parts"
import { Button } from "@/components/ui/button"
import { posthog } from "@/lib/posthog"
import { reloadIfStaleDeployment } from "@/lib/stale-deployment"

/** A page that failed, with the rest of admin still around it. */
export default function AdminError({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => {
    if (reloadIfStaleDeployment(error)) return
    posthog.captureException(error)
  }, [error])
  return (
    <AdminPage title="Something went wrong">
      <AdminEmpty icon={IconAlertTriangle} title="This page couldn't be opened" action={<Button onClick={reset}>Try again</Button>}>
        Nothing was changed. Try again, or open something else.
      </AdminEmpty>
    </AdminPage>
  )
}
