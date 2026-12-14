"use client"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import { IconCalendarEvent, IconDots, IconFilter, IconPlus, IconSearch, IconTrash, IconUser } from "@tabler/icons-react"
import { preloadCalendar } from "@/components/date-input"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { onReturn } from "@/lib/on-return"
import { readAgain } from "@/lib/read-again"
import { isWorkspaceControl } from "@/lib/workspace/interaction"
import {
  bidName,
  byCompleted,
  byDue,
  filterMyTodos,
  groupMyTodos,
  TODO_GROUPINGS,
  type MyTodo,
  type MyTodoGroup,
  type MyTodos,
  type TodoGrouping,
  type TodoScope,
  type TodoState
} from "@/lib/workspace/my-todos"
import { todoStatus, type TodoStatus } from "@/lib/workspace/statuses"
import { addTodo, listMyTodos, removeTodos, renameTodo, updateTodos, type TodoPatch } from "@/lib/workspace/todo-actions"
import { dueLabel } from "@/lib/workspace/todo-dates"
import { withTodoStatus } from "@/lib/workspace/todos"
import { cn } from "@/lib/utils"
import { PeoplePicker, personOf } from "./people-picker"
import { StatusLabel } from "./stage-presentation"
import { StatusMenu } from "./status-menu"
import { BarButton, SelectionBar, useTableView, ViewMenu } from "./table-view"
import { DuePicker, TodoAssigneeField, TodoDueField, TodoStatusField } from "./todo-fields"
import { useRowSelection } from "./use-row-selection"
import { useBoard } from "./workspace-board"
import { useWorkspace } from "./workspace-provider"
import { WorkspaceRowsSkeleton } from "./workspace-skeleton"

/** What can change on a row. A status is the whole status, so the row can show it before it is saved. */
type Change = { label?: string; status?: TodoStatus; due_on?: string | null; assignee_id?: string | null }
type Op = { ids: string[]; change: Change } | { ids: string[]; remove: true }
type Loaded = { key: string; data: MyTodos | null; failed: boolean }

const applied = (item: MyTodo, { status, ...rest }: Change): MyTodo => {
  const next = { ...item, ...rest }
  return status ? withTodoStatus(next, status) : next
}
const count = (number: number) => `${number} to-do${number === 1 ? "" : "s"}`

/**
 * The to-dos of one workspace, and every change made to them here. Changes show
 * at once and are undone with a message if they can't be saved. A to-do that
 * stops matching the list (finished, or given to someone else) stays where it
 * is until `forget`, so nothing disappears from under the cursor.
 */
export function useMyTodos(companyId: string | null, identity: string | null, reloadKey: string, onChanged: () => void) {
  const { trackOperation } = useWorkspace()
  const [view, setView] = useState<{ scope: TodoScope; state: TodoState }>({ scope: "mine", state: "open" })
  const owner = companyId && identity ? `${identity}:${companyId}` : null
  const key = owner ? `${owner}:${view.scope}:${view.state}` : null
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  // The badge keeps its number while another list loads.
  const [summary, setSummary] = useState<{ owner: string; mine: number; solo: boolean } | null>(null)
  const [ops, setOps] = useState<Op[]>([])
  const [kept, setKept] = useState<Map<string, MyTodo>>(() => new Map())
  const latest = useRef(0)
  const changed = useRef(onChanged)
  useEffect(() => {
    changed.current = onChanged
  })
  const load = useCallback(() => {
    if (!key || !owner || !companyId) return Promise.resolve()
    const request = ++latest.current
    return readAgain(() => listMyTodos(companyId, view.scope, view.state))
      .catch(() => null)
      .then((data) => {
        if (request !== latest.current) return
        if (data) setSummary({ owner, mine: data.mine, solo: data.solo })
        setLoaded((previous) => (data ? { key, data, failed: false } : { key, data: previous?.key === key ? previous.data : null, failed: true }))
      })
  }, [key, owner, companyId, view])
  useEffect(() => {
    void load()
    return onReturn(() => void load())
  }, [load, reloadKey])

  const current = loaded && loaded.key === key ? loaded : null
  const items = useMemo(() => {
    if (!current?.data) return []
    const rows = new Map(current.data.items.map((item) => [item.id, item]))
    for (const [id, item] of kept) if (!rows.has(id)) rows.set(id, item)
    for (const op of ops)
      for (const id of op.ids) {
        const row = rows.get(id)
        if (!row) continue
        if ("remove" in op) rows.delete(id)
        else rows.set(id, applied(row, op.change))
      }
    return [...rows.values()].sort(view.state === "done" ? byCompleted : byDue)
  }, [current, kept, ops, view.state])

  /** Runs one save with its result shown from the start. False when it failed. */
  async function run(op: Op, save: () => Promise<{ ok: true } | { ok: false; code: string; message: string }>) {
    const before = items.filter((item) => op.ids.includes(item.id))
    setOps((previous) => [...previous, op])
    const result = await trackOperation(save()).catch(() => ({ ok: false as const, code: "unavailable", message: "Your change couldn’t be saved. Try again." }))
    // A read that began before this was saved would put the old values back.
    latest.current++
    setOps((previous) => previous.filter((entry) => entry !== op))
    if (result.ok) {
      setLoaded((previous) =>
        previous?.data
          ? {
              ...previous,
              data: {
                ...previous.data,
                items: previous.data.items.flatMap((item) => (!op.ids.includes(item.id) ? [item] : "remove" in op ? [] : [applied(item, op.change)]))
              }
            }
          : previous
      )
      setKept((previous) => {
        const next = new Map(previous)
        if ("remove" in op) for (const id of op.ids) next.delete(id)
        // Only these two can take a to-do out of the list it is in.
        else if (op.change.status || op.change.assignee_id !== undefined) for (const item of before) next.set(item.id, applied(item, op.change))
        else for (const id of op.ids) if (next.has(id)) next.set(id, applied(next.get(id)!, op.change))
        return next
      })
      changed.current()
    } else {
      toast.error(result.message)
      if (result.code === "gone") setKept(new Map())
    }
    void load()
    return result.ok
  }
  async function change(rows: MyTodo[], next: Change) {
    const { status, ...rest } = next
    const patch: TodoPatch = { ...(rest.due_on !== undefined ? { due_on: rest.due_on } : null), ...(rest.assignee_id !== undefined ? { assignee_id: rest.assignee_id } : null), ...(status ? { status: status.id } : null) }
    const ids = rows.map((item) => item.id)
    return run({ ids, change: next }, () => updateTodos(companyId!, ids, patch))
  }
  const rename = (item: MyTodo, label: string) => run({ ids: [item.id], change: { label } }, () => renameTodo(companyId!, item.id, label))
  const remove = (rows: MyTodo[]) => {
    const ids = rows.map((item) => item.id)
    return run({ ids, remove: true }, () => removeTodos(companyId!, ids))
  }
  /** Adds deleted to-dos again, with the date, person and status they had. */
  async function restore(rows: MyTodo[], statuses: TodoStatus[]) {
    let missed = 0
    let bare = 0
    await trackOperation(
      (async () => {
        for (const item of rows) {
          const id = crypto.randomUUID()
          const added = await addTodo(companyId!, item.bid_id, id, item.label).catch(() => null)
          if (!added?.ok) {
            missed++
            continue
          }
          const status = todoStatus(item, statuses)
          const patch: TodoPatch = { ...(item.due_on ? { due_on: item.due_on } : null), ...(item.assignee_id ? { assignee_id: item.assignee_id } : null), ...(status.id !== "todo" ? { status: status.id } : null) }
          if (Object.keys(patch).length && !(await updateTodos(companyId!, [id], patch).catch(() => null))?.ok) bare++
        }
      })()
    )
    if (missed) toast.error(`${count(missed)} couldn’t be put back.`)
    else if (bare) toast.error(`${bare === 1 ? "It’s" : "They’re"} back, but without the date, person and status.`)
    changed.current()
    void load()
  }
  const forget = useCallback(() => setKept(new Map()), [])
  return {
    ...view,
    show: (next: Partial<typeof view>) => {
      setKept(new Map())
      setView((previous) => ({ ...previous, ...next }))
    },
    items,
    /** How many there are in all, past the most that are read at once. */
    total: current?.data?.total ?? 0,
    read: current?.data?.items.length ?? 0,
    mine: summary && summary.owner === owner ? summary.mine : null,
    solo: summary && summary.owner === owner ? summary.solo : null,
    status: current?.data ? "ready" : current?.failed ? "error" : "loading",
    reload: load,
    change,
    rename,
    remove,
    restore,
    forget
  } as const
}
export type MyTodosState = ReturnType<typeof useMyTodos>

const GROUP_LABELS: Record<TodoGrouping, string> = { due: "Due date", status: "Status", tender: "Tender" }

/** To-dos across every bid, in the same table as the bids: tick rows, or change a status, date or person in place. */
export function MyTodosView({ todos, ready, now, onOpenBid, onNew }: { todos: MyTodosState; /** The workspace's statuses have been read. */ ready: boolean; now: number; onOpenBid: (bidId: string) => void; onNew: () => void }) {
  const { statuses } = useBoard()
  const list = statuses.todo.statuses
  const [query, setQuery] = useState("")
  const [status, setStatus] = useState("all")
  const [view, setView] = useTableView<{ assignee: boolean; group: string }>("todos", { assignee: true, group: "due" })
  const grouping = TODO_GROUPINGS.find((value) => value === view.group) ?? "due"
  const [renaming, setRenaming] = useState<string | null>(null)
  const { forget, state, scope } = todos
  // Leaving the tab ends the visit: finished to-dos are gone from here next time.
  useEffect(() => forget, [forget])

  const options = list.filter((option) => (option.group === "done") === (state === "done"))
  const picked = options.some((option) => option.id === status) ? status : "all"
  const shown = filterMyTodos(todos.items, query, picked, list)
  const groups: MyTodoGroup[] = state === "done" && grouping === "due" ? (shown.length ? [{ key: "done", label: "", items: shown }] : []) : groupMyTodos(shown, grouping, list, now)
  const rows = groups.flatMap((group) => group.items)
  const selection = useRowSelection(rows.map((item) => item.id))
  const selected = rows.filter((item) => selection.has(item.id))
  const filters = (picked !== "all" ? 1 : 0) + (scope === "all" ? 1 : 0)
  const narrowed = Boolean(query.trim()) || picked !== "all"
  const clear = () => {
    setQuery("")
    setStatus("all")
  }
  function remove(items: MyTodo[]) {
    void todos.remove(items).then((ok) => {
      if (!ok) return
      toast(`${items.length === 1 ? "To-do" : count(items.length)} deleted`, {
        description: items.length === 1 ? items[0].label : undefined,
        action: { label: "Undo", onClick: () => void todos.restore(items, list) }
      })
    })
  }

  return (
    <div className={cn("flex flex-col gap-4", selected.length && "pb-24")}>
      <div className="flex flex-wrap items-center gap-2 md:flex-nowrap">
        <InputGroup className="w-full min-w-0 sm:w-auto sm:min-w-52 sm:flex-1 lg:max-w-80">
          <InputGroupAddon>
            <IconSearch />
          </InputGroupAddon>
          <InputGroupInput type="search" enterKeyHint="search" aria-label="Find a to-do" placeholder="Find a to-do" value={query} maxLength={200} onChange={(event) => setQuery(event.target.value)} />
        </InputGroup>
        <ToggleGroup
          type="single"
          spacing={0}
          value={state}
          onValueChange={(value) => {
            if (value !== "open" && value !== "done") return
            setStatus("all")
            selection.setAll(false)
            todos.show({ state: value })
          }}
          aria-label="Show to-dos"
          className="w-full rounded-lg bg-muted p-1 sm:w-auto"
        >
          {(["open", "done"] as const).map((value) => (
            <ToggleGroupItem
              key={value}
              value={value}
              className="h-8 flex-1 rounded-md! px-3 text-muted-foreground hover:bg-transparent hover:text-foreground data-[state=on]:bg-card data-[state=on]:text-foreground data-[state=on]:shadow-2xs max-md:h-9 sm:flex-none"
            >
              {value === "open" ? "Open" : "Done"}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="outline" className="shrink-0" aria-label={filters ? `Filter, ${filters} on` : "Filter"}>
              <IconFilter data-icon="inline-start" />
              Filter
              {filters ? <Badge className="h-5 min-w-5 px-1.5 tabular-nums">{filters}</Badge> : null}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            {todos.solo ? null : (
              <>
                <DropdownMenuLabel>Assigned to</DropdownMenuLabel>
                <DropdownMenuRadioGroup value={scope} onValueChange={(value) => todos.show({ scope: value as TodoScope })}>
                  <DropdownMenuRadioItem value="mine">Me</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="all">Everyone</DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuLabel>Status</DropdownMenuLabel>
            <DropdownMenuRadioGroup value={picked} onValueChange={setStatus}>
              <DropdownMenuRadioItem value="all">All statuses</DropdownMenuRadioItem>
              {options.map((option) => (
                <DropdownMenuRadioItem key={option.id} value={option.id}>
                  <StatusLabel look={option} />
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        <ViewMenu columns={[{ id: "assignee", label: "Assignee", shown: view.assignee }]} onColumn={(_, shownNow) => setView({ assignee: shownNow })}>
          <DropdownMenuLabel>Group by</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={grouping} onValueChange={(value) => setView({ group: value })}>
            {TODO_GROUPINGS.map((value) => (
              <DropdownMenuRadioItem key={value} value={value} className="pointer-coarse:min-h-10">
                {GROUP_LABELS[value]}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
          <DropdownMenuSeparator />
        </ViewMenu>
        {narrowed ? (
          <Button type="button" variant="ghost" onClick={clear}>
            Clear filters
          </Button>
        ) : null}
      </div>

      {todos.status === "error" ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm text-muted-foreground">Your to-dos couldn’t be loaded.</p>
          <Button size="sm" onClick={() => void todos.reload()}>
            Retry
          </Button>
        </div>
      ) : todos.status === "loading" || !ready ? (
        <WorkspaceRowsSkeleton label="Loading to-dos" />
      ) : !rows.length ? (
        <Empty className="items-start justify-start gap-3 px-0 py-8 text-left">
          <EmptyHeader className="max-w-md items-start">
            <EmptyTitle>{narrowed ? "No matching to-dos" : state === "done" ? "Nothing finished yet" : todos.solo || scope === "all" ? "No open to-dos" : "Nothing on your plate"}</EmptyTitle>
            <EmptyDescription>
              {narrowed
                ? "Adjust your search or clear the filters."
                : state === "done"
                  ? "Finished to-dos are kept here."
                  : todos.solo || scope === "all"
                    ? "Add what needs doing for a bid and track it here."
                    : "To-dos given to you, and unassigned ones on your bids, show up here."}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent className="flex-row items-start">
            {narrowed ? (
              <Button size="sm" variant="outline" onClick={clear}>
                Clear filters
              </Button>
            ) : state === "open" ? (
              <Button size="sm" variant="outline" onClick={onNew}>
                <IconPlus data-icon="inline-start" />
                New to-do
              </Button>
            ) : null}
          </EmptyContent>
        </Empty>
      ) : (
        <div className="overflow-hidden border-y bg-card md:rounded-xl md:border-0 md:ring-1 md:ring-border">
          <Table>
            <TableHeader className="hidden md:table-header-group [&_th]:px-3">
              <TableRow>
                <TableHead className="w-10">
                  <Checkbox className="cursor-pointer" aria-label="Select all to-dos shown" checked={selection.all} onCheckedChange={(checked) => selection.setAll(checked === true)} />
                </TableHead>
                <TableHead className="min-w-56 md:w-2/5">To-do</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Due</TableHead>
                {view.assignee ? <TableHead>Assignee</TableHead> : null}
                <TableHead className="w-12">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            {groups.map((group) => (
              <TableBody key={group.key} className="[&_tr:last-child]:border-b last:[&_tr:last-child]:border-b-0">
                {group.label ? (
                  <TableRow className="bg-muted/50 hover:bg-muted/50 max-md:grid">
                    <th colSpan={view.assignee ? 6 : 5} scope="colgroup" className="px-3 py-2 text-left text-xs font-medium max-md:px-1">
                      <span className={cn("inline-flex max-w-full items-center gap-2 text-muted-foreground", group.key === "overdue" && grouping === "due" && "text-destructive")}>
                        {group.status ? <StatusLabel look={group.status} /> : <span className="line-clamp-1 min-w-0 whitespace-normal">{group.label}</span>}
                        <span className="tabular-nums">{group.items.length}</span>
                      </span>
                    </th>
                  </TableRow>
                ) : null}
                {group.items.map((item) => (
                  <TodoRow
                    key={item.id}
                    item={item}
                    now={now}
                    assignee={view.assignee}
                    showBid={grouping !== "tender"}
                    checkbox={selection.row(item.id)}
                    renaming={renaming === item.id}
                    onRenaming={(on) => setRenaming(on ? item.id : null)}
                    onRename={(label) => void todos.rename(item, label)}
                    onChange={(next) => void todos.change([item], next)}
                    onRemove={() => remove([item])}
                    onOpen={() => onOpenBid(item.bid_id)}
                  />
                ))}
              </TableBody>
            ))}
          </Table>
        </div>
      )}
      {todos.status === "ready" && todos.total > todos.read ? (
        <p className="text-xs text-muted-foreground">
          Showing the {state === "done" ? "latest" : "first"} {todos.read} of {todos.total}. {state === "open" ? "Finish a few to see the rest." : ""}
        </p>
      ) : null}
      {selected.length ? <TodoBulkBar items={selected} now={now} todos={todos} onClear={() => selection.setAll(false)} onRemove={() => remove(selected)} /> : null}
    </div>
  )
}

function TodoRow({
  item,
  now,
  assignee,
  showBid,
  checkbox,
  renaming,
  onRenaming,
  onRename,
  onChange,
  onRemove,
  onOpen
}: {
  item: MyTodo
  now: number
  assignee: boolean
  /** Left out when the rows are already grouped under their tender. */
  showBid: boolean
  checkbox: ReturnType<ReturnType<typeof useRowSelection>["row"]>
  renaming: boolean
  onRenaming: (on: boolean) => void
  onRename: (label: string) => void
  onChange: (change: Change) => void
  onRemove: () => void
  onOpen: () => void
}) {
  const done = item.completed_at !== null
  return (
    <TableRow
      aria-selected={checkbox.checked}
      className="grid cursor-pointer grid-cols-[1.5rem_auto_auto_minmax(0,1fr)_auto] items-center gap-x-1 gap-y-1.5 px-1 py-3.5 hover:bg-transparent has-aria-expanded:bg-transparent md:table-row md:p-0"
      onClick={(event) => {
        if (isWorkspaceControl(event.target)) return
        event.currentTarget.querySelector<HTMLButtonElement>("[data-workspace-open]")?.focus()
        onOpen()
      }}
    >
      <TableCell className="row-span-2 self-start px-0 py-0 md:px-3 md:py-2.5">
        <Checkbox className="relative mt-0.5 cursor-pointer before:absolute before:-inset-3.5 before:content-[''] md:mt-0 md:before:hidden" aria-label={`Select ${item.label}`} {...checkbox} />
      </TableCell>
      <TableCell className="col-span-4 min-w-0 px-0 py-0 whitespace-normal md:px-3 md:py-2.5">
        {renaming ? (
          <RenameField
            label={item.label}
            onDone={(label) => {
              onRenaming(false)
              if (label) onRename(label)
            }}
          />
        ) : (
          <Button
            type="button"
            data-workspace-open
            variant="link"
            className={cn(
              "h-auto w-full cursor-pointer justify-start p-0 text-left text-sm leading-snug font-medium whitespace-normal text-foreground hover:text-primary dark:hover:text-chart-1",
              done && "text-muted-foreground line-through"
            )}
            onClick={(event) => {
              event.stopPropagation()
              onOpen()
            }}
          >
            <span className="line-clamp-3 min-w-0 wrap-anywhere">{item.label}</span>
          </Button>
        )}
        {showBid ? <p className="mt-1 line-clamp-1 text-xs leading-relaxed wrap-anywhere text-muted-foreground">{bidName(item)}</p> : null}
      </TableCell>
      <TableCell className="col-start-2 row-start-2 px-0 py-0 md:px-3 md:py-2.5">
        <TodoStatusField item={item} onChange={(status) => onChange({ status })} className="max-md:max-w-36" />
      </TableCell>
      <TableCell className="col-start-3 row-start-2 px-0 py-0 md:px-1.5 md:py-2.5">
        <TodoDueField named item={item} closingAt={item.closing_at} now={now} align="start" onChange={(due_on) => onChange({ due_on })} />
      </TableCell>
      {assignee ? (
        <TableCell className="col-start-4 row-start-2 min-w-0 justify-self-end px-0 py-0 md:max-w-44 md:px-1.5 md:py-2.5">
          <TodoAssigneeField named item={item} align="start" onChange={(assignee_id) => onChange({ assignee_id })} />
        </TableCell>
      ) : null}
      <TableCell className="col-start-5 row-start-2 justify-self-end px-0 py-0 md:px-3 md:py-2.5">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button data-workspace-control type="button" variant="ghost" size="icon-sm" aria-label={`More actions for ${item.label}`} onClick={(event) => event.stopPropagation()}>
              <IconDots />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-40"
            onClick={(event) => event.stopPropagation()}
            onCloseAutoFocus={(event) => {
              // The name field takes the focus instead.
              if (renaming) event.preventDefault()
            }}
          >
            <DropdownMenuItem onSelect={onOpen}>Open bid</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onRenaming(true)}>Rename</DropdownMenuItem>
            <DropdownMenuItem variant="destructive" onSelect={onRemove}>
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  )
}

/** The name as a field: Enter or leaving it saves, Escape puts the old one back. */
function RenameField({ label, onDone }: { label: string; onDone: (label: string | null) => void }) {
  const [value, setValue] = useState(label)
  const field = useRef<HTMLInputElement>(null)
  const finished = useRef(false)
  useEffect(() => {
    // After the menu that opened this has closed.
    const timer = setTimeout(() => {
      field.current?.focus()
      field.current?.select()
    }, 0)
    return () => clearTimeout(timer)
  }, [])
  const finish = (save: boolean) => {
    if (finished.current) return
    finished.current = true
    const next = value.trim()
    onDone(save && next && next !== label ? next : null)
  }
  return (
    <Input
      ref={field}
      aria-label="To-do name"
      value={value}
      maxLength={200}
      enterKeyHint="done"
      autoComplete="off"
      onClick={(event) => event.stopPropagation()}
      onChange={(event) => setValue(event.target.value)}
      onBlur={() => finish(true)}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return
        if (event.key === "Enter") {
          event.preventDefault()
          finish(true)
        } else if (event.key === "Escape") finish(false)
      }}
    />
  )
}

function TodoBulkBar({ items, now, todos, onClear, onRemove }: { items: MyTodo[]; now: number; todos: MyTodosState; onClear: () => void; onRemove: () => void }) {
  const { statuses, roster } = useBoard()
  const list = statuses.todo.statuses
  const [working, setWorking] = useState<string | null>(null)
  async function change(next: Change, said: string) {
    setWorking("Saving…")
    const ok = await todos.change(items, next)
    setWorking(null)
    if (ok) toast.success(`${count(items.length)} ${said}`, { action: { label: "Undo", onClick: () => void undo(items, next) } })
  }
  /** Puts back what each one had, those with the same value together. */
  async function undo(before: MyTodo[], next: Change) {
    const groups = new Map<string, { back: Change; rows: MyTodo[] }>()
    for (const item of before) {
      const back: Change = next.status ? { status: todoStatus(item, list) } : next.due_on !== undefined ? { due_on: item.due_on } : { assignee_id: item.assignee_id }
      const key = JSON.stringify(back)
      groups.set(key, { back, rows: [...(groups.get(key)?.rows ?? []), item] })
    }
    for (const { back, rows } of groups.values()) await todos.change(rows, back)
  }
  const shared = <T,>(value: (item: MyTodo) => T) => (items.every((item) => value(item) === value(items[0])) ? value(items[0]) : undefined)
  const due = shared((item) => item.due_on)
  const person = shared((item) => item.assignee_id)
  return (
    <SelectionBar count={items.length} label="Change the selected to-dos" working={working} onClear={onClear}>
      <StatusMenu
        kind="todo"
        align="center"
        current={shared((item) => todoStatus(item, list).id) ?? null}
        onPick={(status) => void change({ status }, `moved to ${status.label}`)}
        trigger={
          <Button type="button" size="sm" variant="ghost">
            Status
          </Button>
        }
      />
      <DuePicker
        align="center"
        value={due ?? null}
        now={now}
        clearable={items.some((item) => item.due_on)}
        onPick={(due_on) => void change({ due_on }, due_on ? `moved to ${dueLabel(due_on, now)}` : "now without a date")}
        trigger={
          <BarButton icon={<IconCalendarEvent data-icon="inline-start" />} {...preloadCalendar}>
            Due
          </BarButton>
        }
      />
      <PeoplePicker
        align="center"
        label="Assign the selected to-dos to"
        selected={person ? [person] : []}
        some={person === undefined ? [...new Set(items.flatMap((item) => item.assignee_id ?? []))] : []}
        onPick={(assignee_id) => void change({ assignee_id }, assignee_id ? `given to ${assignee_id === roster.me ? "you" : personOf(roster.members, assignee_id).name}` : "unassigned")}
        trigger={<BarButton icon={<IconUser data-icon="inline-start" />}>Assign</BarButton>}
      />
      <BarButton icon={<IconTrash data-icon="inline-start" />} onClick={onRemove}>
        Delete
      </BarButton>
    </SelectionBar>
  )
}
