"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

import { useAccount } from "@/components/account/account-provider"
import { authPageHref } from "@/lib/auth/redirects"

// Under "Track this bid" for signed-out visitors: what tracking does without an
// account, and what a free account adds. Nothing renders until the account
// state is known.
export function TrackSignedOutNote() {
  const { account } = useAccount()
  const pathname = usePathname()
  if (account.status !== "signed-out") return null
  return (
    <p className="border-t pt-3 text-[0.8125rem] leading-5 text-muted-foreground">
      Tracking saves this bid on this device.{" "}
      <Link
        className="font-medium text-link underline-offset-4 hover:underline"
        data-umami-event="signed_out_prompt_click"
        data-umami-event-surface="tender_rail"
        href={authPageHref("/sign-up", pathname)}
      >
        Create a free account
      </Link>{" "}
      to keep it in a workspace with stages, a checklist and your team.
    </p>
  )
}
