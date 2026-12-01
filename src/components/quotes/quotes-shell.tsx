"use client"
import Link from "next/link"
import type { ReactNode } from "react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useAccount } from "@/components/account/account-provider"
import { useWorkspace } from "@/components/workspace/workspace-provider"
import { workspaceLabel } from "@/lib/auth/account-state"
import { WorkspaceSections } from "./workspace-sections"

export function QuotesSkeleton() {
  return (
    <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6 md:px-6" aria-busy="true">
      <span className="sr-only" role="status">Loading quotes…</span>
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-8 w-full max-w-md" />
      <div className="divide-y border-y md:rounded-lg md:border" aria-hidden="true">
        {[1, 2, 3].map((value) => (
          <div key={value} className="space-y-3 px-3 py-4">
            <Skeleton className="h-4 w-3/4 md:w-2/5" />
            <Skeleton className="h-3 w-1/2 md:w-1/4" />
          </div>
        ))}
      </div>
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
      <main className="mx-auto w-full max-w-7xl px-4 py-8 md:px-6">
        <Alert>
          <AlertDescription>
            {account.message}
            <Button className="ml-3" size="sm" variant="outline" onClick={() => refreshAccount()}>
              Retry account
            </Button>
          </AlertDescription>
        </Alert>
      </main>
    )
  if (account.status === "signed-out")
    return (
      <main className="mx-auto w-full max-w-7xl px-4 py-8 md:px-6">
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
      <main className="mx-auto w-full max-w-7xl px-4 py-8 md:px-6">
        <Empty className="items-start justify-start gap-3 px-0 text-left">
          <EmptyHeader className="max-w-xl items-start gap-2">
            <EmptyTitle className="text-2xl font-semibold">Quotes are not available here</EmptyTitle>
            <EmptyDescription className="text-sm leading-6">
              Quotes are not turned on for {workspaceLabel(account.workspace.name)}. Switch workspace from the account menu, or go back to your bids.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent className="flex-row flex-wrap items-start">
            <Button asChild variant="outline">
              <Link href="/workspace">Go to bids</Link>
            </Button>
          </EmptyContent>
        </Empty>
      </main>
    )
  return (
    <TooltipProvider delayDuration={250}>
      <main inert={workspace.switching} className="mx-auto w-full min-w-0 max-w-7xl space-y-5 px-4 py-6 md:px-6">
        <Toaster position="top-center" duration={2000} visibleToasts={1} />
        {children({
          companyId: account.workspace.id,
          workspaceName: workspaceLabel(account.workspace.name),
          owner: account.workspace.role === "owner"
        })}
      </main>
    </TooltipProvider>
  )
}

export function QuotesHeading({ title, actions }: { title: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="min-w-0 wrap-anywhere text-2xl font-semibold tracking-tight">{title}</h1>
        <WorkspaceSections />
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  )
}
