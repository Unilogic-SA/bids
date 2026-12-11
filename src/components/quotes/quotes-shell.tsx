"use client"
import Link from "next/link"
import type { ComponentProps, ReactNode } from "react"
import { PageBody, PageHeader, PAGE_CONTAINER } from "@/components/page-header"
import { cn } from "@/lib/utils"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useAccount } from "@/components/account/account-provider"
import { useWorkspace } from "@/components/workspace/workspace-provider"
import { workspaceLabel } from "@/lib/auth/account-state"

export function QuotesSkeleton() {
  return (
    <main className="w-full min-w-0" aria-busy="true">
      <span className="sr-only" role="status">Loading quotes…</span>
      <div className="border-b">
        <div className={cn(PAGE_CONTAINER, "flex flex-col gap-3 py-6 sm:flex-row sm:items-start sm:justify-between sm:gap-6 md:py-8")}>
          <Skeleton className="h-8 w-40 md:h-9" />
          <div className="flex gap-2">
            <Skeleton className="h-9 w-32 max-md:h-10" />
            <Skeleton className="h-9 w-28 max-md:h-10" />
          </div>
        </div>
      </div>
      <PageBody>
      <Skeleton className="h-9 w-full max-w-md max-md:h-10" />
      <div className="divide-y border-y md:rounded-lg md:border" aria-hidden="true">
        {[1, 2, 3].map((value) => (
          <div key={value} className="space-y-3 px-3 py-4">
            <Skeleton className="h-4 w-3/4 md:w-2/5" />
            <Skeleton className="h-3 w-1/2 md:w-1/4" />
          </div>
        ))}
      </div>
      </PageBody>
    </main>
  )
}

/**
 * Account and availability states shared by the quote pages. Children render
 * only for a signed-in member of a workspace with quotes turned on.
 */
export function QuotesShell({
  next,
  children
}: {
  next: string
  children: (context: { companyId: string; workspaceName: string; owner: boolean }) => ReactNode
}) {
  const { account, refreshAccount } = useAccount()
  const workspace = useWorkspace()
  if (account.status === "loading") return <QuotesSkeleton />
  if (account.status === "unavailable")
    return (
      <main className={cn(PAGE_CONTAINER, "py-8")}>
        <Alert>
          <AlertDescription>
            {account.message}
            <Button className="ml-3" size="sm" onClick={() => refreshAccount()}>
              Retry account
            </Button>
          </AlertDescription>
        </Alert>
      </main>
    )
  if (account.status === "signed-out")
    return (
      <main className={cn(PAGE_CONTAINER, "py-8")}>
        <Empty className="items-start justify-start gap-3 px-0 text-left">
          <EmptyHeader className="max-w-xl items-start gap-2">
            <EmptyTitle className="text-2xl font-semibold">Quotes</EmptyTitle>
            <EmptyDescription className="text-sm leading-6">Sign in to prepare and download quotes for your workspace.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent className="flex-row flex-wrap items-start">
            <Button asChild>
              <Link href={`/sign-in?next=${encodeURIComponent(next)}`}>Sign in</Link>
            </Button>
          </EmptyContent>
        </Empty>
      </main>
    )
  if (!account.workspace.quotesEnabled)
    return (
      <main className={cn(PAGE_CONTAINER, "py-8")}>
        <Empty className="items-start justify-start gap-3 px-0 text-left">
          <EmptyHeader className="max-w-xl items-start gap-2">
            <EmptyTitle className="text-2xl font-semibold">Quotes are not available here</EmptyTitle>
            <EmptyDescription className="text-sm leading-6">
              Quotes are not turned on for {workspaceLabel(account.workspace.name)}. Switch workspace from the account menu, or go back to your bids.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent className="flex-row flex-wrap items-start">
            <Button asChild>
              <Link href="/workspace">Go to bids</Link>
            </Button>
          </EmptyContent>
        </Empty>
      </main>
    )
  return (
    <TooltipProvider delayDuration={250}>
      <main inert={workspace.switching} className="w-full min-w-0">
        {children({
          companyId: account.workspace.id,
          workspaceName: workspaceLabel(account.workspace.name),
          owner: account.workspace.role === "owner"
        })}
      </main>
    </TooltipProvider>
  )
}

/** The quote pages' header: the shared page header band. */
export function QuotesHeading(props: ComponentProps<typeof PageHeader>) {
  return <PageHeader {...props} />
}
