"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

import { Button } from "@/components/ui/button"
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useAccount } from "@/components/account/account-provider"
import { authPageHref } from "@/lib/auth/redirects"

// A quiet, in-context prompt for signed-out visitors. It describes only what an
// account already does (the workspace), never appears while the account state
// is loading, and is not a pop-up.
export function SignedOutPrompt({
  surface,
  title,
  description,
  className,
}: {
  surface: string
  title: string
  description: string
  className?: string
}) {
  const { account } = useAccount()
  const pathname = usePathname()
  if (account.status !== "signed-out") return null
  return (
    <Card className={className} size="sm" aria-label="Create an account" role="complementary">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
        <CardAction>
          <Button asChild size="sm">
            <Link
              data-umami-event="signed_out_prompt_click"
              data-umami-event-surface={surface}
              href={authPageHref("/sign-up", pathname)}
            >
              Create account
            </Link>
          </Button>
        </CardAction>
      </CardHeader>
    </Card>
  )
}
