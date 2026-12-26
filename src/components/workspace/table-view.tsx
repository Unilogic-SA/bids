"use client"
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react"
import { IconAdjustmentsHorizontal, IconChecks, IconDots, IconFilter, IconRefresh, IconSearch, IconX } from "@tabler/icons-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuGroup, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Spinner } from "@/components/ui/spinner"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { workspacePagination } from "@/lib/workspace/client-state"
import { isWorkspaceControl } from "@/lib/workspace/interaction"
import { cn } from "@/lib/utils"
import type { RowSelection } from "./use-row-selection"

// The parts of every list people work in: bids, to-dos and quotes. shadcn's data
// table (toolbar, rows to tick, row actions, a footer with the count and pages),
// with rows that stack on a phone.

/** How someone likes a table, remembered in this browser. Values of another kind are ignored. */
export function useTableView<T extends Record<string, string | boolean>>(name: string, initial: T) {
  const key = `openbids:view:${name}`
  const [view, setView] = useState<T>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? "{}") as Record<string, unknown>
      return Object.fromEntries(Object.entries(initial).map(([field, value]) => [field, typeof saved[field] === typeof value ? saved[field] : value])) as T
    } catch {
      return initial
    }
  })
  const change = (next: Partial<T>) => {
    const merged = { ...view, ...next }
    setView(merged)
    try {
      localStorage.setItem(key, JSON.stringify(merged))
    } catch {
      // Storage can be unavailable; the choice then lasts for this visit.
    }
  }
  return [view, change] as const
}

/** The row above a table: search first, then the filters. */
export function TableToolbar({ className, ...props }: ComponentProps<"form">) {
  return <form className={cn("flex flex-wrap items-center gap-2", className)} {...props} />
}

export function TableSearch({ label, placeholder = label, ...props }: { label: string } & Omit<ComponentProps<typeof InputGroupInput>, "type">) {
  return (
    <InputGroup className="w-full min-w-0 sm:w-auto sm:min-w-52 sm:flex-1 lg:max-w-80">
      <InputGroupAddon>
        <IconSearch />
      </InputGroupAddon>
      <InputGroupInput type="search" enterKeyHint="search" aria-label={label} placeholder={placeholder} maxLength={200} {...props} />
    </InputGroup>
  )
}

/** "Filters" on the toolbar, with how many filters are on. Goes in a DropdownMenuTrigger. */
export function FilterButton({ active, ...props }: { active: number } & Omit<ComponentProps<typeof Button>, "children">) {
  return (
    <Button type="button" variant="outline" className="shrink-0" aria-label={active ? `Filters, ${active} on` : "Filters"} {...props}>
      <IconFilter data-icon="inline-start" />
      Filters
      {active ? <Badge className="h-5 min-w-5 px-1.5 tabular-nums">{active}</Badge> : null}
    </Button>
  )
}

/** "View" on a table's toolbar: how it is laid out (`children`), then which columns show. */
export function ViewMenu({ columns, onColumn, children }: { columns: { id: string; label: string; shown: boolean; className?: string }[]; onColumn: (id: string, shown: boolean) => void; children?: ReactNode }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" className="shrink-0">
          <IconAdjustmentsHorizontal data-icon="inline-start" />
          View
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-48">
        {children}
        <DropdownMenuLabel>Show</DropdownMenuLabel>
        <DropdownMenuGroup>
          {columns.map((column) => (
            <DropdownMenuCheckboxItem
              key={column.id}
              className={cn("pointer-coarse:min-h-10", column.className)}
              checked={column.shown}
              onCheckedChange={(checked) => onColumn(column.id, checked === true)}
              // Stays open, so the table can be seen changing.
              onSelect={(event) => event.preventDefault()}
            >
              {column.label}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** The table on its card. */
export function ListTable({ head, children }: { head: ReactNode; children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-xl bg-card ring-1 ring-border">
      {/* Set widths where there is room, so columns stay put whatever the rows hold. */}
      <Table className="xl:table-fixed">
        <TableHeader className="hidden md:table-header-group [&_th]:px-3">
          <TableRow className="hover:bg-transparent">{head}</TableRow>
        </TableHeader>
        {children}
      </Table>
    </div>
  )
}
export { TableBody as ListBody, TableHead as ListHead }

/** The header's checkbox, which ticks every row on this page. Phones have it in the bar. */
export function SelectAllHead({ selection, label, disabled }: { selection: RowSelection; label: string; disabled?: boolean }) {
  return (
    <TableHead className="w-10">
      <Checkbox className="cursor-pointer" aria-label={label} disabled={disabled} checked={selection.all} onCheckedChange={(checked) => selection.setAll(checked === true)} {...selection.head()} />
    </TableHead>
  )
}

/**
 * One row: a grid on a phone (`className` sets its columns), a table row from `md`
 * up. A click anywhere but on a control opens it.
 */
export function ListRow({ selected, onOpen, className, ...props }: { selected: boolean; onOpen: () => void } & Omit<ComponentProps<typeof TableRow>, "onClick">) {
  return (
    <TableRow
      data-state={selected ? "selected" : undefined}
      className={cn(
        "group/row grid cursor-pointer px-4 py-3 data-[state=selected]:bg-primary/5 data-[state=selected]:hover:bg-primary/5 data-[state=selected]:has-aria-expanded:bg-primary/5 md:table-row md:p-0",
        className
      )}
      onClick={(event) => {
        // A menu or dialog opened from the row isn't inside it, though its clicks arrive here.
        if (!event.currentTarget.contains(event.target as Node) || isWorkspaceControl(event.target)) return
        event.currentTarget.querySelector<HTMLElement>("[data-workspace-open]")?.focus()
        onOpen()
      }}
      {...props}
    />
  )
}

/** A row's checkbox, easy to hit with a thumb. */
export function SelectCell({ selection, id, name, disabled, className }: { selection: RowSelection; id: string; name: string; disabled?: boolean; className?: string }) {
  return (
    <TableCell className={cn("relative px-0 py-0 md:px-3 md:py-2.5", className)}>
      <Checkbox
        className="relative mt-0.5 cursor-pointer before:absolute before:-inset-3.5 before:content-[''] md:mt-0 md:before:hidden"
        aria-label={`Select ${name}`}
        disabled={disabled}
        {...selection.row(id)}
      />
      {/* The bar comes after every row, so the keyboard gets a short way there. */}
      {selection.latest === id ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="pointer-events-none absolute top-1/2 left-10 z-10 -translate-y-1/2 opacity-0 focus-visible:pointer-events-auto focus-visible:opacity-100"
          onClick={() => document.getElementById(BAR_ID)?.focus()}
        >
          Go to actions
        </Button>
      ) : null}
    </TableCell>
  )
}
const BAR_ID = "selection-actions"

/** The "..." on a row, in a DropdownMenuTrigger. */
export function RowMenuButton({ name, busy = false, ...props }: { name: string; /** Something chosen from it is under way. */ busy?: boolean } & Omit<ComponentProps<typeof Button>, "children">) {
  return (
    <Button data-workspace-control type="button" variant="ghost" size="icon-sm" aria-label={`More actions for ${name}`} {...props}>
      {busy ? <Spinner /> : <IconDots />}
    </Button>
  )
}

/** Under the table: how many there are, Refresh, and the pages when there is more than one. */
export function ListFooter({
  total,
  page,
  shown,
  one,
  many = `${one}s`,
  loading,
  onRefresh,
  onPage
}: {
  total: number
  page: number
  /** Rows on this page. */
  shown: number
  one: string
  many?: string
  loading: boolean
  onRefresh: () => void
  onPage: (page: number) => void
}) {
  const { start, end, pages } = workspacePagination(total, page, shown)
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
      <span className="flex items-center gap-2 tabular-nums">
        <span>
          {pages > 1 ? `${start}–${end} of ` : null}
          {total} {total === 1 ? one : many}
        </span>
        <Button type="button" size="sm" variant="ghost" disabled={loading} onClick={onRefresh}>
          <IconRefresh data-icon="inline-start" className={loading ? "animate-spin" : undefined} />
          {loading ? "Updating…" : "Refresh"}
        </Button>
      </span>
      {pages > 1 ? (
        <div className="flex items-center gap-2 tabular-nums">
          <Button type="button" size="sm" variant="outline" disabled={page <= 1 || loading} onClick={() => onPage(page - 1)}>
            Previous
          </Button>
          <span>
            Page {page} of {pages}
          </span>
          <Button type="button" size="sm" variant="outline" disabled={page >= pages || loading} onClick={() => onPage(page + 1)}>
            Next
          </Button>
        </div>
      ) : null}
    </div>
  )
}

/** A button in the selection bar; phones show only its icon. */
export function BarButton({ icon, children, className, ...props }: { icon: ReactNode; children: string } & Omit<ComponentProps<typeof Button>, "children">) {
  return (
    <Button type="button" size="sm" variant="ghost" aria-label={children} {...props} className={cn("max-sm:w-9 max-sm:px-0", className)}>
      {icon}
      <span className="max-sm:hidden">{children}</span>
    </Button>
  )
}

/** Floats over the table once rows are ticked, with what can be done to all of them. Escape closes it. */
export function SelectionBar({
  selection,
  count,
  label,
  working,
  failure,
  children
}: {
  selection: RowSelection
  count: number
  label: string
  /** What is being saved, such as "Moving…"; the bar waits until it's done. */
  working: string | null
  /** What went wrong last. The rows it went wrong for stay ticked. */
  failure?: string
  children: ReactNode
}) {
  const latest = useRef({ selection, working })
  useEffect(() => {
    latest.current = { selection, working }
  })
  useEffect(() => {
    // An open menu or dialog takes its own Escape first, and a field keeps it.
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || latest.current.working !== null) return
      if (event.target instanceof HTMLElement && event.target.closest("input,textarea,[contenteditable='true'],[role='dialog'],[role='menu']")) return
      latest.current.selection.clear()
    }
    document.addEventListener("keydown", escape)
    return () => document.removeEventListener("keydown", escape)
  }, [])
  const bar = useRef<HTMLElement>(null)
  const waiting = working !== null
  const waited = useRef(waiting)
  useEffect(() => {
    // Buttons lose the focus while they wait, so the keyboard picks up here.
    if (waited.current && !waiting && document.activeElement === document.body) bar.current?.focus({ preventScroll: true })
    waited.current = waiting
  }, [waiting])
  return (
    <section
      ref={bar}
      id={BAR_ID}
      tabIndex={-1}
      aria-label={label}
      className="fixed inset-x-4 bottom-[max(var(--tab-bar,0px),1rem,env(safe-area-inset-bottom))] z-40 mx-auto w-fit max-w-[calc(100vw-2rem)] rounded-xl border bg-popover p-1.5 shadow-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <div className="flex items-center gap-1">
        <span className="shrink-0 px-2 text-sm font-medium tabular-nums" role="status">
          {working ?? (
            <>
              {count}
              <span className="max-sm:sr-only"> selected</span>
            </>
          )}
        </span>
        <fieldset disabled={working !== null} className="flex min-w-0 items-center gap-1">
          {children}
          {/* Phones have no header row, so ticking them all sits here. */}
          {selection.all === true ? null : (
            <BarButton className="md:hidden" icon={<IconChecks data-icon="inline-start" />} onClick={() => selection.setAll(true)}>
              Select all
            </BarButton>
          )}
        </fieldset>
        <Button type="button" size="icon-sm" variant="ghost" className="shrink-0 text-muted-foreground" aria-label="Clear selection" title="Clear selection" disabled={working !== null} onClick={selection.clear}>
          <IconX />
        </Button>
      </div>
      {failure ? (
        <p className="max-w-lg px-2 pt-1 pb-0.5 text-sm text-destructive" role="alert">
          {failure} {count === 1 ? "It’s" : "They’re"} still selected.
        </p>
      ) : null}
    </section>
  )
}
