"use client"

import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Fragment, Suspense, type ComponentProps, type MouseEvent, type ReactNode } from "react"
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
import { TenderListingBackLink } from "@/components/tender-listing-return-link"
import { parseListingReturnHref } from "@/lib/tenders/navigation"
import { cn } from "@/lib/utils"
import { usePreviousPage, type PreviousPage } from "./navigation-history"

export type TrailItem = { name: string; path: string }

/** What BreadcrumbLink hands its link, such as the hover colour. */
type LinkProps = Omit<ComponentProps<typeof Link>, "href" | "onClick" | "children">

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
 * Phones show only the back control with its destination; from `sm` up the
 * breadcrumb takes its place, so a page never shows both.
 */
export function PageTrail({ items, listingRoot, beforeLeave, actions, className }: PageTrailProps) {
  const parent = items.length > 1 ? items[items.length - 2] : null
  return (
    <div className={cn("flex min-h-8 min-w-0 flex-wrap items-center gap-x-2 gap-y-3", className)}>
      {parent ? (
        <div className="flex min-w-0 sm:hidden">
          <Suspense fallback={<BackControl target={{ href: parent.path, label: parent.name }} history={false} />}>
            <ResolvedBackControl parent={parent} listingRoot={listingRoot} beforeLeave={beforeLeave} />
          </Suspense>
        </div>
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
                    // Suspense stays outside, so the link itself gets the breadcrumb's hover.
                    <Suspense
                      fallback={
                        <BreadcrumbLink asChild>
                          <CrumbLink href={item.path} beforeLeave={beforeLeave}>
                            {item.name}
                          </CrumbLink>
                        </BreadcrumbLink>
                      }
                    >
                      <BreadcrumbLink asChild>
                        {index === 0 && listingRoot ? (
                          <TenderListingBackLink>{item.name}</TenderListingBackLink>
                        ) : index === items.length - 2 ? (
                          <ParentCrumbLink parent={item} beforeLeave={beforeLeave} />
                        ) : (
                          <CrumbLink href={item.path} beforeLeave={beforeLeave}>
                            {item.name}
                          </CrumbLink>
                        )}
                      </BreadcrumbLink>
                    </Suspense>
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

function ResolvedBackControl({
  parent,
  listingRoot,
  beforeLeave,
}: Pick<PageTrailProps, "listingRoot" | "beforeLeave"> & { parent: TrailItem }) {
  const previous = usePreviousPage()
  const from = useSearchParams().getAll("from")
  // A tender opened from Discover in a new tab has no history, but its address says where it came from.
  const listing = listingRoot && from.length ? { href: parseListingReturnHref(from), label: "Discover tenders" } : null
  return (
    <BackControl
      target={previous ?? listing ?? { href: parent.path, label: parent.name }}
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
    <Button
      asChild
      variant="ghost"
      className="-ml-[9px] min-w-0 shrink gap-1.5 px-2 text-muted-foreground hover:text-foreground"
    >
      <Link href={target.href} onClick={onClick} aria-label={`Back to ${target.label}`}>
        <IconArrowLeft aria-hidden="true" />
        <span className="truncate">{target.label}</span>
      </Link>
    </Button>
  )
}

/**
 * The parent crumb returns to the page the visitor came from when that page is the
 * parent, so a filtered or paged list comes back as it was (filters, page and scroll).
 */
function ParentCrumbLink({ parent, beforeLeave, ...props }: { parent: TrailItem; beforeLeave?: () => Promise<boolean> } & LinkProps) {
  const previous = usePreviousPage()
  const router = useRouter()
  if (!previous || previous.href.split(/[?#]/)[0] !== parent.path) {
    return (
      <CrumbLink {...props} href={parent.path} beforeLeave={beforeLeave}>
        {parent.name}
      </CrumbLink>
    )
  }
  return (
    <Link
      {...props}
      href={previous.href}
      onClick={(event) => {
        if (isModified(event)) return
        event.preventDefault()
        void (async () => {
          if (beforeLeave && !(await beforeLeave())) return
          router.back()
        })()
      }}
    >
      {parent.name}
    </Link>
  )
}

function CrumbLink({
  href,
  beforeLeave,
  children,
  ...props
}: {
  href: string
  beforeLeave?: () => Promise<boolean>
  children: ReactNode
} & LinkProps) {
  const router = useRouter()
  return (
    <Link
      {...props}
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
