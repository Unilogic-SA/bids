"use client"

import { useState, useSyncExternalStore, type ReactNode } from "react"

import { PAGE_CONTAINER } from "@/components/page-header"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"

const WIDE = "(min-width: 64rem)"
const subscribe = (listener: () => void) => {
  const media = window.matchMedia(WIDE)
  media.addEventListener("change", listener)
  return () => media.removeEventListener("change", listener)
}
/** The conversation and its details fit side by side. */
export const useWide = () => useSyncExternalStore(subscribe, () => window.matchMedia(WIDE).matches, () => true)

export type SpaceTab = "chat" | "details"

/**
 * A service space: a heading, the conversation, and the details beside it. Below
 * lg the two share the screen and tabs switch between them. Both stay on the
 * page, so a half-written message and the place in the conversation are kept.
 */
export function SpaceLayout({
  trail,
  title,
  badge,
  actions,
  chat,
  details,
  tab,
  onTabChange,
  detailsLabel = "Details",
}: {
  trail: ReactNode
  title: ReactNode
  badge?: ReactNode
  actions?: ReactNode
  chat: ReactNode
  details: ReactNode
  tab: SpaceTab
  onTabChange: (tab: SpaceTab) => void
  detailsLabel?: string
}) {
  return (
    <Tabs value={tab} onValueChange={(value) => onTabChange(value as SpaceTab)} data-chat-space data-bottom-bar className="min-h-0 w-full min-w-0 gap-0 bg-background">
      <header className={cn(PAGE_CONTAINER, "flex shrink-0 flex-col gap-2 pt-3 pb-3 md:pt-4 short:flex-row short:items-center short:gap-4 short:py-1.5 keyboard:pt-2 keyboard:pb-2 short:keyboard:hidden")}>
        <div className="min-w-0 short:flex-1 keyboard:hidden">{trail}</div>
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2.5 short:flex-nowrap">
          <h1 className="min-w-0 truncate text-lg font-semibold tracking-tight md:text-xl short:sr-only keyboard:text-base">{title}</h1>
          {badge}
          {actions ? <div className="ml-auto flex items-center gap-2">{actions}</div> : null}
          <TabsList className="w-full sm:w-auto lg:hidden short:w-auto sm:not-first:ml-auto keyboard:hidden pointer-coarse:h-10!">
            <TabsTrigger value="chat" className="sm:px-4">
              Messages
            </TabsTrigger>
            <TabsTrigger value="details" className="sm:px-4">
              {detailsLabel}
            </TabsTrigger>
          </TabsList>
        </div>
      </header>
      <div className="mx-auto grid min-h-0 w-full max-w-7xl flex-1 grid-cols-1 grid-rows-1 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-5 lg:px-6 lg:pb-5 xl:grid-cols-[minmax(0,1fr)_23rem]">
        <TabsContent
          value="chat"
          forceMount
          tabIndex={-1}
          className="flex min-h-0 min-w-0 flex-col border-t bg-card [grid-area:1/1] data-[state=inactive]:max-lg:invisible lg:rounded-xl lg:border-t-0 lg:ring-1 lg:ring-foreground/10 lg:[grid-area:auto]"
        >
          {chat}
        </TabsContent>
        <TabsContent
          value="details"
          forceMount
          tabIndex={-1}
          className="min-h-0 min-w-0 overflow-y-auto overscroll-contain border-t bg-background [grid-area:1/1] data-[state=inactive]:max-lg:invisible lg:-mx-1 lg:border-t-0 lg:px-1 lg:[grid-area:auto]"
        >
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] lg:p-0 lg:py-px">{details}</div>
        </TabsContent>
      </div>
    </Tabs>
  )
}

export const useSpaceTab = () => useState<SpaceTab>("chat")

export function SpaceSkeleton() {
  return (
    <div data-chat-space data-bottom-bar className="flex w-full flex-col" aria-busy="true">
      <span role="status" className="sr-only">
        Loading your request…
      </span>
      <div className={cn(PAGE_CONTAINER, "flex flex-col gap-3 py-4")}>
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-7 w-56" />
      </div>
      <div className="mx-auto grid min-h-0 w-full max-w-7xl flex-1 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-5 lg:px-6 lg:pb-5 xl:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="flex flex-col justify-end gap-4 border-t bg-card p-4 lg:rounded-xl lg:border-t-0 lg:ring-1 lg:ring-foreground/10">
          <Skeleton className="h-24 w-3/5 self-end rounded-xl" />
          <Skeleton className="h-14 w-1/2 rounded-xl" />
          <Skeleton className="h-11 w-full rounded-2xl" />
        </div>
        <div className="hidden flex-col gap-4 lg:flex">
          <Skeleton className="h-36 rounded-xl" />
          <Skeleton className="h-48 rounded-xl" />
        </div>
      </div>
    </div>
  )
}
