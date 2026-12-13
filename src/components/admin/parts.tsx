import Form from "next/form"
import Link from "next/link"
import type { ComponentProps, ReactNode } from "react"
import { IconAlertTriangle, IconSearch, type Icon } from "@tabler/icons-react"

import { PageBody, PageHeader } from "@/components/page-header"
import { PageTrail } from "@/components/navigation/page-trail"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Pagination, PaginationContent, PaginationItem, PaginationNext, PaginationPrevious } from "@/components/ui/pagination"
import { cn } from "@/lib/utils"

/** Every admin page: the app's page header, then the content on the same edge. */
export function AdminPage({
  trail,
  children,
  className,
  ...header
}: Omit<ComponentProps<typeof PageHeader>, "trail" | "children" | "className"> & {
  trail?: ComponentProps<typeof PageTrail>["items"]
  children: ReactNode
  className?: string
}) {
  return (
    <>
      <PageHeader {...header} trail={trail ? <PageTrail items={trail} /> : undefined} />
      <PageBody className={cn("flex flex-col gap-5 space-y-0", className)}>{children}</PageBody>
    </>
  )
}

/** The white card every list and block sits in. */
export const ADMIN_CARD = "rounded-xl bg-card text-card-foreground ring-1 ring-foreground/10"
export const ADMIN_LIST = cn(ADMIN_CARD, "divide-y overflow-hidden")
/** A whole list row that opens something. */
export const ADMIN_ROW =
  "outline-none transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"

export function AdminSection({ title, action, children, className }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  const id = `section-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`
  return (
    <section aria-labelledby={id} className={cn("flex min-w-0 flex-col gap-3", className)}>
      <div className="flex min-h-6 flex-wrap items-center justify-between gap-2">
        <h2 id={id} className="text-sm font-semibold">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}

/** Label and value pairs, two across from `sm`. */
export function AdminFacts({ facts, className }: { facts: { label: string; value: ReactNode }[]; className?: string }) {
  return (
    <dl className={cn("grid grid-cols-2 gap-x-6 gap-y-4 text-sm sm:grid-cols-3", className)}>
      {facts.map((fact) => (
        <div key={fact.label} className="min-w-0">
          <dt className="text-xs text-muted-foreground">{fact.label}</dt>
          <dd className="mt-0.5 font-medium wrap-break-word tabular-nums">{fact.value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function AdminProblem({ children }: { children: ReactNode }) {
  return (
    <Alert variant="destructive">
      <IconAlertTriangle />
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  )
}

export function AdminEmpty({ icon: Glyph, title, children, action }: { icon?: Icon; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <Empty className={cn(ADMIN_CARD, "flex-none py-12")}>
      <EmptyHeader>
        {Glyph ? (
          <EmptyMedia variant="icon">
            <Glyph />
          </EmptyMedia>
        ) : null}
        <EmptyTitle>{title}</EmptyTitle>
        {children ? <EmptyDescription>{children}</EmptyDescription> : null}
      </EmptyHeader>
      {action ? <EmptyContent>{action}</EmptyContent> : null}
    </Empty>
  )
}

/** Searches the list on this page. `keep` carries other filters along. */
export function AdminSearch({ action, query, label, keep, className }: { action: string; query: string; label: string; keep?: Record<string, string | undefined>; className?: string }) {
  return (
    <Form action={action} role="search" aria-label={label} className={cn("flex w-full min-w-0 items-center gap-2 sm:max-w-sm", className)}>
      {Object.entries(keep ?? {}).map(([name, value]) => (value ? <input key={name} type="hidden" name={name} value={value} /> : null))}
      <InputGroup className="min-w-0 flex-1 bg-card dark:bg-input/30">
        <InputGroupAddon>
          <IconSearch />
        </InputGroupAddon>
        <InputGroupInput key={query} name="q" type="search" defaultValue={query} placeholder={label} aria-label={label} maxLength={100} autoComplete="off" enterKeyHint="search" />
      </InputGroup>
      {query ? (
        <Button asChild variant="ghost">
          <Link href={withParams(action, keep ?? {})}>Clear</Link>
        </Button>
      ) : null}
    </Form>
  )
}

export function withParams(path: string, params: Record<string, string | number | null | undefined>) {
  const search = new URLSearchParams()
  for (const [name, value] of Object.entries(params)) if (value) search.set(name, String(value))
  return search.size ? `${path}?${search}` : path
}

export type LinkTab = { href: string; label: string; count?: number; current: boolean }

/** Views of one list, as links, looking like the app's tabs. Scrolls sideways on a phone. */
export function LinkTabs({ label, tabs }: { label: string; tabs: LinkTab[] }) {
  return (
    <nav aria-label={label} className="no-scrollbar -mx-4 max-w-[100vw] min-w-0 overflow-x-auto px-4 md:mx-0 md:max-w-full md:px-0">
      <ul className="inline-flex h-9 items-center rounded-lg bg-muted p-[3px] text-muted-foreground pointer-coarse:h-10">
        {tabs.map((tab) => (
          <li key={tab.href} className="h-full">
            <Link
              href={tab.href}
              aria-current={tab.current ? "page" : undefined}
              scroll={false}
              className="flex h-full items-center gap-1.5 rounded-md px-3 text-sm font-medium whitespace-nowrap outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:bg-card aria-[current=page]:text-foreground aria-[current=page]:shadow-sm"
            >
              {tab.label}
              {tab.count ? <span className="text-xs text-muted-foreground tabular-nums">{tab.count}</span> : null}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export function AdminPager({ page, pages, href }: { page: number; pages: number; href: (page: number) => string }) {
  if (pages <= 1) return null
  return (
    <Pagination>
      <PaginationContent>
        <PaginationItem>{page > 1 ? <PaginationPrevious href={href(page - 1)} /> : null}</PaginationItem>
        <PaginationItem>
          <span className="px-3 text-sm text-muted-foreground tabular-nums">
            Page {page} of {pages}
          </span>
        </PaginationItem>
        <PaginationItem>{page < pages ? <PaginationNext href={href(page + 1)} /> : null}</PaginationItem>
      </PaginationContent>
    </Pagination>
  )
}
