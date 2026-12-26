"use client"
import type { ComponentProps, ReactNode } from "react"
import { IconCheck, IconChevronDown, IconPencil } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu"
import type { Look, StatusKind, WorkspaceStatuses } from "@/lib/workspace/statuses"
import { cn } from "@/lib/utils"
import { StatusLabel, statusTriggerClass } from "./stage-presentation"
import { useBoard } from "./workspace-board"

export const STATUS_ITEM = "cursor-pointer data-disabled:cursor-default"

/** The pill that shows a status and opens its menu. */
export function StatusButton({ look, className, ...props }: { look: Look } & ComponentProps<typeof Button>) {
  return (
    <Button
      type="button"
      // Its colours come from the status; outline would paint over them in dark mode.
      variant="default"
      size="xs"
      {...props}
      className={cn("max-w-44 min-w-0 cursor-pointer gap-1.5 disabled:cursor-not-allowed", statusTriggerClass(look.color), className)}
    >
      <StatusLabel look={look} />
      <IconChevronDown data-icon="inline-end" />
    </Button>
  )
}

type StatusOf<K extends StatusKind> = WorkspaceStatuses[K]["statuses"][number]

/**
 * Every status menu, for bids and to-dos alike: "Edit statuses" on top, then the
 * workspace's own list. `children` adds choices that aren't statuses.
 */
export function StatusMenu<K extends StatusKind>({
  kind,
  current,
  onPick,
  children,
  trigger,
  align = "start"
}: {
  kind: K
  /** The status shown as chosen, or null for several rows at once. */
  current: string | null
  onPick: (status: StatusOf<K>) => void
  trigger: ReactNode
  children?: ReactNode
  align?: "start" | "center" | "end"
}) {
  const { statuses, editStatuses } = useBoard()
  const list = statuses[kind].statuses as StatusOf<K>[]
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="w-52" data-workspace-control onClick={(event) => event.stopPropagation()}>
        <DropdownMenuItem className={STATUS_ITEM} onSelect={() => editStatuses(kind)}>
          <IconPencil className="text-muted-foreground" />
          Edit statuses
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          {list.map((status) => (
            <DropdownMenuItem
              key={status.id}
              className={STATUS_ITEM}
              aria-current={status.id === current || undefined}
              onSelect={() => {
                if (status.id !== current) onPick(status)
              }}
            >
              <StatusLabel look={status} className="flex-1" />
              {status.id === current ? <IconCheck className="text-muted-foreground" /> : null}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
