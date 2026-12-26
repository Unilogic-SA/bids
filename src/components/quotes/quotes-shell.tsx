"use client"
import Link from "next/link"
import type { ComponentProps, ReactNode } from "react"
import { PageBody, PageHeader, PAGE_CONTAINER, PAGE_HEADER } from "@/components/page-header"
import { cn } from "@/lib/utils"
import { LoadFailure } from "@/components/load-failure"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useAccount } from "@/components/account/account-provider"
import { useWorkspace } from "@/components/workspace/workspace-provider"
import { PageHeaderSkeleton, WorkspaceRowsSkeleton } from "@/components/workspace/workspace-skeleton"
import { workspaceLabel } from "@/lib/auth/account-state"

export function QuotesSkeleton() {
  return (
    <main className="w-full min-w-0" aria-busy="true">
      <span className="sr-only" role="status">Loading quotes…</span>
      <PageHeaderSkeleton title="w-19" actions={["w-31", "w-25"]} />
      <PageBody>
        <div className="flex flex-wrap items-center gap-2" aria-hidden="true">
          <Skeleton className="h-(--control) w-full sm:w-80" />
          <Skeleton className="h-(--control) w-19" />
          <Skeleton className="h-(--control) w-19 max-md:hidden" />
        </div>
        <WorkspaceRowsSkeleton label="Loading quotes" />
      </PageBody>
    </main>
  )
}

const card = "rounded-xl bg-card ring-1 ring-border"

/** Laid out like the loaded quote: header, the client and lines cards, and the summary beside them. */
export function QuoteSkeleton() {
  return (
    <div aria-busy="true">
      <span className="sr-only" role="status">Loading quote…</span>
      <div className={cn(PAGE_CONTAINER, PAGE_HEADER)} aria-hidden="true">
        <Skeleton className="h-5 w-31" />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
          <Skeleton className="h-7 w-24 md:h-8" />
          <div className="flex gap-2">
            <Skeleton className="h-(--control-sm) w-32" />
            <Skeleton className="h-(--control-sm) w-31 max-lg:hidden" />
            <Skeleton className="h-(--control-sm) w-29 max-lg:hidden" />
            <Skeleton className="size-(--control-sm)" />
          </div>
        </div>
      </div>
      <PageBody>
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]" aria-hidden="true">
          <div className="min-w-0 space-y-4">
            <div className={cn(card, "divide-y")}>
              <div className="px-4 py-3"><Skeleton className="h-(--control-sm) w-40" /></div>
              <div className="grid gap-4 p-4 md:grid-cols-2">
                {["h-(--control)", "h-(--control)", "h-24", "h-24"].map((height, index) => (
                  <div key={index} className="space-y-1.5">
                    <Skeleton className="h-3.5 w-24" />
                    <Skeleton className={cn("w-full", height)} />
                  </div>
                ))}
              </div>
            </div>
            <div className={cn(card, "divide-y")}>
              <div className="px-4 py-3"><Skeleton className="h-10 w-64 max-w-full" /></div>
              <div className="space-y-3 p-4">
                <Skeleton className="h-32 w-full" />
                <Skeleton className="h-(--control) w-24" />
              </div>
            </div>
          </div>
          <div className={cn(card, "space-y-4 p-4")}>
            <Skeleton className="h-6 w-24" />
            {[1, 2, 3, 4, 5].map((value) => (
              <div key={value} className="flex justify-between">
                <Skeleton className="h-5 w-24" />
                <Skeleton className="h-5 w-20" />
              </div>
            ))}
          </div>
        </div>
      </PageBody>
    </div>
  )
}

/**
 * Account and availability states shared by the quote pages. Children render
 * only for a signed-in member of a workspace with quotes turned on.
 */
export function QuotesShell({
  next,
  skeleton = <QuotesSkeleton />,
  children
}: {
  next: string
  /** Shown while the account loads. */
  skeleton?: ReactNode
  children: (context: { companyId: string; workspaceName: string; owner: boolean }) => ReactNode
}) {
  const { account, refreshAccount } = useAccount()
  const workspace = useWorkspace()
  if (account.status === "loading") return skeleton
  if (account.status === "unavailable")
    return (
      <main className={cn(PAGE_CONTAINER, "py-8")}>
        <LoadFailure onRetry={() => refreshAccount()}>{account.message}</LoadFailure>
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
