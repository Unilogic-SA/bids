"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { Fragment, Suspense, type MouseEvent, type ReactNode } from "react"
import { IconArrowLeft } from "@tabler/icons-react"

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { TenderListingBackLink } from "@/components/tender-listing-return-link"
import { cn } from "@/lib/utils"
import { usePreviousPage, type PreviousPage } from "./navigation-history"

export type TrailItem = { name: string; path: string }

type PageTrailProps = {
  /** From the top of the hierarchy down to this page, which is last. */
  items: TrailItem[]
  /** The first crumb returns to the Discover results the visitor opened this page from. */
  listingRoot?: boolean
  /** Runs before leaving the page; resolve false to stay (for example, unsaved work). */
  beforeLeave?: () => Promise<boolean>
  /** Page-level actions aligned to the right of the trail. */
  actions?: ReactNode
  className?: string
}

/**
 * The one navigation row for every page below a main section.
 *
 * - Back returns to where the visitor actually was (the previous OpenBids page,
 *   with its filters, page and scroll), or to the parent page after a direct visit.
 * - The breadcrumb shows where this page sits, and every level is a link.
 *
 * Phones show the back control with its destination; the breadcrumb appears
 * from `sm` up, where there is room for it.
 */
export function PageTrail({ items, listingRoot, beforeLeave, actions, className }: PageTrailProps) {
  const parent = items.length > 1 ? items[items.length - 2] : null
  return (
    <div className={cn("flex min-h-8 min-w-0 items-center gap-2", className)}>
      {parent ? (
        <Suspense fallback={<BackControl target={{ href: parent.path, label: parent.name }} history={false} />}>
          <ResolvedBackControl parent={parent} beforeLeave={beforeLeave} />
        </Suspense>
      ) : null}
      {parent ? (
        <Separator orientation="vertical" className="hidden data-vertical:h-4 data-vertical:self-center sm:block" />
      ) : null}
      <Breadcrumb className="hidden min-w-0 sm:block">
        <BreadcrumbList className="flex-nowrap">
          {items.map((item, index) => {
            const last = index === items.length - 1
            return (
              <Fragment key={`${index}:${item.path}`}>
                {index > 0 ? <BreadcrumbSeparator /> : null}
                <BreadcrumbItem className={cn(last ? "min-w-0" : "shrink-0")}>
                  {last ? (
                    <BreadcrumbPage className="truncate">{item.name}</BreadcrumbPage>
                  ) : (
                    <BreadcrumbLink asChild>
                      {index === 0 && listingRoot ? (
                        <TenderListingBackLink>{item.name}</TenderListingBackLink>
                      ) : (
                        <CrumbLink href={item.path} beforeLeave={beforeLeave}>
                          {item.name}
                        </CrumbLink>
                      )}
                    </BreadcrumbLink>
                  )}
                </BreadcrumbItem>
              </Fragment>
            )
          })}
        </BreadcrumbList>
      </Breadcrumb>
      {actions ? <div className="ml-auto flex shrink-0 items-center gap-1.5">{actions}</div> : null}
    </div>
  )
}

function ResolvedBackControl({ parent, beforeLeave }: { parent: TrailItem; beforeLeave?: () => Promise<boolean> }) {
  const previous = usePreviousPage()
  return (
    <BackControl
      target={previous ?? { href: parent.path, label: parent.name }}
      history={Boolean(previous)}
      beforeLeave={beforeLeave}
    />
  )
}

function BackControl({
  target,
  history,
  beforeLeave,
}: {
  target: PreviousPage
  history: boolean
  beforeLeave?: () => Promise<boolean>
}) {
  const router = useRouter()

  function onClick(event: MouseEvent<HTMLAnchorElement>) {
    if (isModified(event)) return
    if (!history && !beforeLeave) return
    event.preventDefault()
    void (async () => {
      if (beforeLeave && !(await beforeLeave())) return
      // Stepping back restores the earlier page as it was, scroll included.
      if (history) router.back()
      else router.push(target.href)
    })()
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          asChild
          variant="ghost"
          className="-ml-2 h-8 min-w-0 shrink gap-1.5 px-2 text-muted-foreground hover:text-foreground sm:-ml-1.5 sm:size-7 sm:max-w-none sm:px-0"
        >
          <Link href={target.href} onClick={onClick} aria-label={`Back to ${target.label}`}>
            <IconArrowLeft aria-hidden="true" />
            <span className="truncate sm:sr-only">{target.label}</span>
          </Link>
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="hidden sm:block">
        Back to {target.label}
      </TooltipContent>
    </Tooltip>
  )
}

function CrumbLink({
  href,
  beforeLeave,
  children,
}: {
  href: string
  beforeLeave?: () => Promise<boolean>
  children: ReactNode
}) {
  const router = useRouter()
  return (
    <Link
      href={href}
      onClick={(event) => {
        if (!beforeLeave || isModified(event)) return
        event.preventDefault()
        void beforeLeave().then((ok) => ok && router.push(href))
      }}
    >
      {children}
    </Link>
  )
}

function isModified(event: MouseEvent) {
  return event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0
}
