"use client"

import { unstable_rethrow, useRouter } from "next/navigation"
import { useTransition } from "react"
import { toast } from "sonner"

type Outcome = { ok: boolean; message?: string }

/**
 * Runs an admin change, says how it went, and redraws the page. `done` is the
 * message when the action has none of its own. Answers whether it worked.
 */
export function useAdminAction() {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const run = (work: () => Promise<Outcome>, options: { done?: string; onDone?: () => void } = {}) =>
    startTransition(async () => {
      const result = await work().catch((error): Outcome => {
        unstable_rethrow(error)
        return { ok: false, message: "That didn't go through. Check your connection and try again." }
      })
      if (!result.ok) return void toast.error(result.message ?? "That didn't work. Please try again.")
      options.onDone?.()
      const message = options.done ?? result.message
      if (message) toast.success(message)
      router.refresh()
    })
  return { pending, run }
}
