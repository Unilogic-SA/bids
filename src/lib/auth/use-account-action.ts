"use client"

import { useActionState, useCallback } from "react"
import { unstable_isUnrecognizedActionError, unstable_rethrow } from "next/navigation"

const UNREACHABLE = "We could not reach OpenBids. Check your connection and try again."
const UPDATED = "OpenBids was updated while this page was open. Reload the page, then try again."

/**
 * `useActionState` for account forms. Without this, a request that got no
 * answer (a dropped connection, or Cloudflare's 503) replaced the whole page
 * with the error screen and lost what was typed. The form now stays and says so.
 * It never sends twice: the first request may have gone through.
 */
export function useAccountAction<State>(
  action: (state: Awaited<State>, form: FormData) => Promise<State>,
  initial: Awaited<State>,
  failed: (message: string, form: FormData) => Awaited<State>
) {
  const answered = useCallback(
    async (state: Awaited<State>, form: FormData) => {
      try {
        return await action(state, form)
      } catch (error) {
        // A successful sign-in arrives here as a redirect.
        unstable_rethrow(error)
        return failed(unstable_isUnrecognizedActionError(error) ? UPDATED : UNREACHABLE, form)
      }
    },
    [action, failed]
  )
  // The server renders the plain action, so the form also works before its JavaScript arrives.
  return useActionState(typeof window === "undefined" ? action : answered, initial)
}
