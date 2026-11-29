"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

import { useAccount } from "@/components/account/account-provider"
import { authPageHref } from "@/lib/auth/redirects"

// Under "Track this bid" for signed-out visitors. Nothing renders until the
// account state is known.
export function TrackSignedOutNote() {
  const { account } = useAccount()
  const pathname = usePathname()
  if (account.status !== "signed-out") return null
  return (
    <p className="text-xs text-muted-foreground">
      Saved on this device only.{" "}
      <Link
        className="font-medium text-foreground underline underline-offset-4"
        data-umami-event="signed_out_prompt_click"
        data-umami-event-surface="tender_rail"
        href={authPageHref("/sign-up", pathname)}
      >
        Create an account
      </Link>{" "}
      to track it in a workspace with stages and a checklist.
    </p>
  )
}
