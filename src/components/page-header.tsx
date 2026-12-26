import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

/**
 * The one page header: a band with the page title on the left and the page's
 * actions on the right, starting at the same left edge as every other page.
 *
 * - `trail`: the PageTrail or SeoBreadcrumbs row above the title, for pages
 *   below a main section.
 * - `actions`: buttons for the page as a whole, right-aligned from `sm` up.
 * - `controls`: small buttons that change what the title names, such as a
 *   month's arrows, on the title's own line at every width.
 * - `children`: extra lines under the description (counts, meta).
 *
 * The band is `max-w-7xl` like Discover; reading pages keep a narrow text
 * width inside the band rather than centring the band itself.
 */
export function PageHeader({
  title,
  description,
  trail,
  actions,
  controls,
  children,
  className,
  titleId,
}: {
  title: ReactNode
  description?: ReactNode
  trail?: ReactNode
  actions?: ReactNode
  controls?: ReactNode
  children?: ReactNode
  className?: string
  titleId?: string
}) {
  return (
    <header className={cn(className)}>
      <div className={cn(PAGE_CONTAINER, PAGE_HEADER)}>
        {trail}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
          <div className="flex min-w-0 flex-col gap-2">
            <div className={controls ? "flex items-center justify-between gap-3 sm:justify-start" : "contents"}>
              <h1 id={titleId} className="text-xl font-semibold tracking-tight md:text-2xl">
                {title}
              </h1>
              {controls}
            </div>
            {description ? (
              <p className="max-w-2xl text-sm leading-6 text-muted-foreground">{description}</p>
            ) : null}
            {children}
          </div>
          {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
      </div>
    </header>
  )
}

/** The content edge every page shares: centred `max-w-7xl` with the page padding. */
export const PAGE_CONTAINER = "mx-auto w-full max-w-7xl px-4 md:px-6"

/** The spacing of the header band, for headers that lay out their own content. */
export const PAGE_HEADER = "flex flex-col gap-4 pt-6"

/** The space above and below the content of every public page. */
export const PAGE_MAIN = "py-6"

/** Main content with a side column on desktop, the same width and gap on every page that has one. */
export const TWO_COLUMNS = "grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-6"

/** The content under a PageHeader on app pages, on the same edge as the header. */
export function PageBody({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn(PAGE_CONTAINER, PAGE_MAIN, "min-w-0 space-y-5", className)}>{children}</div>
}
