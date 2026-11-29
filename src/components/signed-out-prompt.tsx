"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { IconLayoutKanban } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { useAccount } from "@/components/account/account-provider"
import { authPageHref } from "@/lib/auth/redirects"
import { cn } from "@/lib/utils"

// A quiet, in-context prompt for signed-out visitors. It describes only what an
// account already does (the shared workspace), never appears while the account
// state is loading, and is not a pop-up.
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
    <aside
      aria-label="Create an account"
      className={cn(
        "flex flex-col gap-4 rounded-lg border bg-canvas p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5",
        className
      )}
    >
      <div className="flex min-w-0 gap-3">
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-background text-primary ring-1 ring-border">
          <IconLayoutKanban aria-hidden="true" className="size-4" />
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-[0.9375rem] font-semibold">{title}</p>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
      </div>
      <div className="flex shrink-0 gap-2 pl-11 sm:pl-0">
        <Button asChild>
          <Link
            data-umami-event="signed_out_prompt_click"
            data-umami-event-surface={surface}
            href={authPageHref("/sign-up", pathname)}
          >
            Create free account
          </Link>
        </Button>
        <Button asChild variant="ghost">
          <Link href={authPageHref("/sign-in", pathname)}>Sign in</Link>
        </Button>
      </div>
    </aside>
  )
}
