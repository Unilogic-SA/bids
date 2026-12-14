"use client"
import { useState, type ComponentProps, type ReactNode } from "react"
import { IconAdjustmentsHorizontal, IconX } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuGroup, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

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

/** "View" on a table's toolbar: how it is laid out (`children`), then which columns show. */
export function ViewMenu({ columns, onColumn, children }: { columns: { id: string; label: string; shown: boolean }[]; onColumn: (id: string, shown: boolean) => void; children?: ReactNode }) {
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
              className="pointer-coarse:min-h-10"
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

/** A button in the selection bar; phones show only its icon. */
export function BarButton({ icon, children, className, ...props }: { icon: ReactNode; children: string } & Omit<ComponentProps<typeof Button>, "children">) {
  return (
    <Button type="button" size="sm" variant="ghost" aria-label={children} {...props} className={cn("max-sm:w-9 max-sm:px-0", className)}>
      {icon}
      <span className="max-sm:hidden">{children}</span>
    </Button>
  )
}

/** Floats over the table once rows are ticked, with what can be done to all of them. */
export function SelectionBar({
  count,
  label,
  working,
  onClear,
  note,
  children
}: {
  count: number
  label: string
  /** What is being saved, such as "Moving…"; the bar waits until it's done. */
  working: string | null
  onClear: () => void
  note?: ReactNode
  children: ReactNode
}) {
  return (
    <section
      aria-label={label}
      className="fixed inset-x-4 bottom-[max(var(--tab-bar,0px),1rem,env(safe-area-inset-bottom))] z-40 mx-auto w-fit max-w-[calc(100vw-2rem)] rounded-xl border bg-popover p-1.5 shadow-lg"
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
        </fieldset>
        <Button type="button" size="icon-sm" variant="ghost" className="shrink-0 text-muted-foreground" aria-label="Clear selection" title="Clear selection" disabled={working !== null} onClick={onClear}>
          <IconX />
        </Button>
      </div>
      {note}
    </section>
  )
}
