"use client"
import { useEffect, useState, type FormEvent } from "react"
import { IconCheck, IconSearch, IconSelector } from "@tabler/icons-react"
import { DateInput } from "@/components/date-input"
import { OptionSelect } from "@/components/option-select"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { focusOnOpen } from "@/lib/focus"
import { addTodo, updateTodos } from "@/lib/workspace/todo-actions"
import type { WorkspacePage } from "@/lib/workspace/types"
import { fetchAgain } from "@/lib/read-again"
import { useBoard } from "./workspace-board"
import { useWorkspace } from "./workspace-provider"

type BidChoice = { id: string; title: string; reference: string | null }

/**
 * A to-do with a date and a person, on one bid chosen here or on every bid in
 * `bids`. `due` is the date it starts with. `onDone` gets how many bids it was added to.
 */
export function NewTodoDialog({ bids, due: startDue = "", onClose, onDone }: { bids?: string[]; due?: string; onClose: () => void; onDone: (added: number) => void }) {
  const { companyId, trackOperation } = useWorkspace()
  const { members, me } = useBoard().roster
  const team = members && members.length > 1 ? members : null
  const [label, setLabel] = useState("")
  const [bid, setBid] = useState<BidChoice | null>(null)
  const [due, setDue] = useState(startDue)
  const [assignee, setAssignee] = useState(me ?? "")
  const [saving, setSaving] = useState(false)
  const [tried, setTried] = useState(false)
  const [error, setError] = useState("")
  // Added, but without its date or person: trying again here would add it twice.
  const [bare, setBare] = useState(false)
  // Bids that still need it: after a failure only those are tried again.
  const [left, setLeft] = useState(bids ?? [])
  const many = bids ? bids.length : 0

  async function save(event: FormEvent) {
    event.preventDefault()
    setTried(true)
    const targets = bids ? left : bid ? [bid.id] : []
    if (!label.trim() || !targets.length || saving || !companyId) return
    setSaving(true)
    setError("")
    const added: string[] = []
    const missed: string[] = []
    let message = ""
    let incomplete = false
    const patch = { ...(due ? { due_on: due } : null), ...(team && assignee ? { assignee_id: assignee } : null) }
    await trackOperation(
      (async () => {
        for (const target of targets) {
          const id = crypto.randomUUID()
          const result = await addTodo(companyId, target, id, label).catch(() => null)
          if (result?.ok) added.push(id)
          else {
            missed.push(target)
            message = result?.message ?? "Check your connection and try again."
          }
        }
        if (added.length && Object.keys(patch).length) {
          const result = await updateTodos(companyId, added, patch).catch(() => null)
          if (!result?.ok) incomplete = true
        }
      })()
    )
    setSaving(false)
    if (added.length) onDone(added.length)
    if (!missed.length && !incomplete) return onClose()
    if (bids) setLeft(missed)
    setBare(!missed.length)
    setError(!missed.length ? "It was added, but its date and person weren’t saved. Set them in the list." : targets.length > 1 ? `${missed.length} of ${targets.length} bids didn’t get it. ${message}` : message)
  }

  return (
    <Dialog open onOpenChange={(open) => (open || saving ? undefined : onClose())}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={(event) => void save(event)} className="contents">
          <DialogHeader className="pr-8">
            <DialogTitle>{many > 1 ? `Add a to-do to ${many} bids` : "New to-do"}</DialogTitle>
            <DialogDescription>{many > 1 ? "Each bid gets its own copy to finish." : "Something to get done for a bid."}</DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field data-invalid={(tried && !label.trim()) || undefined}>
              <FieldLabel htmlFor="new-todo-label">To-do</FieldLabel>
              <Input
                id="new-todo-label"
                ref={focusOnOpen}
                value={label}
                maxLength={200}
                autoComplete="off"
                placeholder="Such as: get the tax clearance letter"
                aria-invalid={(tried && !label.trim()) || undefined}
                disabled={saving}
                onChange={(event) => setLabel(event.target.value)}
              />
              {tried && !label.trim() ? <FieldError>Say what needs doing.</FieldError> : null}
            </Field>
            {bids ? null : (
              <Field data-invalid={(tried && !bid) || undefined}>
                <FieldLabel htmlFor="new-todo-bid">Bid</FieldLabel>
                <BidPicker id="new-todo-bid" value={bid} disabled={saving} invalid={tried && !bid} onChange={setBid} />
                {tried && !bid ? <FieldError>Choose the bid it’s for.</FieldError> : null}
              </Field>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="new-todo-due">Due (optional)</FieldLabel>
                <DateInput id="new-todo-due" value={due} disabled={saving} placeholder="No date" onValueChange={setDue} />
              </Field>
              {team ? (
                <Field>
                  <FieldLabel htmlFor="new-todo-assignee">Assignee</FieldLabel>
                  <OptionSelect
                    id="new-todo-assignee"
                    value={assignee}
                    disabled={saving}
                    onValueChange={setAssignee}
                    options={[{ value: "", label: "No one" }, ...[...team].sort((a, b) => Number(b.id === me) - Number(a.id === me)).map((member) => ({ value: member.id, label: member.id === me ? `${member.name} (you)` : member.name }))]}
                  />
                </Field>
              ) : null}
            </div>
          </FieldGroup>
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
              {bare ? "Close" : "Cancel"}
            </Button>
            {bare ? null : (
              <Button type="submit" disabled={saving}>
                {saving ? "Adding…" : "Add to-do"}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Any bid being worked on, found by typing. Shows the 50 that close first until then. */
function BidPicker({ id, value, invalid, disabled, onChange }: { id: string; value: BidChoice | null; invalid: boolean; disabled: boolean; onChange: (bid: BidChoice) => void }) {
  const { companyId } = useWorkspace()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [found, setFound] = useState<{ query: string; bids: BidChoice[] | null } | null>(null)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!open || !companyId) return
    const controller = new AbortController()
    const timer = setTimeout(
      async () => {
        try {
          const response = await fetchAgain(`/api/workspace?${new URLSearchParams({ company: companyId, q: query })}`, { cache: "no-store", credentials: "same-origin", signal: controller.signal })
          if (!response.ok) throw new Error("Bids unavailable")
          const page = (await response.json()) as WorkspacePage
          setFound({ query, bids: page.items.map((bid) => ({ id: bid.id, title: bid.tender.title || bid.tender.tender_no || "Saved tender", reference: bid.tender.tender_no })) })
        } catch {
          if (!controller.signal.aborted) setFound({ query, bids: null })
        }
      },
      query ? 250 : 0
    )
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [open, query, companyId, attempt])
  const loading = !found || found.query !== query
  return (
    <Popover modal open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          data-field-trigger=""
          disabled={disabled}
          aria-invalid={invalid || undefined}
          className="w-full min-w-0 justify-between border-input bg-transparent text-base font-normal md:text-sm"
        >
          <span className={value ? "truncate" : "truncate text-muted-foreground"}>{value?.title ?? "Choose a bid"}</span>
          <IconSelector className="text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-(--radix-popover-trigger-width) gap-1 p-1">
        <InputGroup>
          <InputGroupAddon>
            <IconSearch />
          </InputGroupAddon>
          <InputGroupInput type="search" value={query} maxLength={200} placeholder="Search your bids" aria-label="Search your bids" autoComplete="off" onChange={(event) => setQuery(event.target.value)} />
        </InputGroup>
        {loading ? (
          <p role="status" className="px-2 py-1.5 text-xs text-muted-foreground">
            Loading bids…
          </p>
        ) : !found.bids ? (
          <div className="flex items-center justify-between gap-2 px-2 py-1 text-xs text-muted-foreground">
            Your bids could not be loaded.
            <Button type="button" variant="link" size="sm" className="h-auto px-0" onClick={() => { setFound(null); setAttempt((current) => current + 1) }}>
              Try again
            </Button>
          </div>
        ) : found.bids.length ? (
          <ul className="max-h-56 overflow-y-auto" aria-label="Bids">
            {found.bids.map((bid) => (
              <li key={bid.id}>
                <Button
                  type="button"
                  variant="ghost"
                  aria-pressed={bid.id === value?.id}
                  className="h-auto min-h-9 w-full justify-start gap-2 px-2 py-1.5 text-left font-normal whitespace-normal"
                  onClick={() => {
                    onChange(bid)
                    setOpen(false)
                  }}
                >
                  <span className="grid min-w-0 flex-1">
                    <span className="line-clamp-2 wrap-anywhere">{bid.title}</span>
                    {bid.reference && bid.reference !== bid.title ? <span className="truncate text-xs text-muted-foreground">{bid.reference}</span> : null}
                  </span>
                  {bid.id === value?.id ? <IconCheck className="text-muted-foreground" /> : null}
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-2 py-1.5 text-xs text-muted-foreground">{query ? "No bids match that." : "Save a tender first, then add to-dos to it."}</p>
        )}
      </PopoverContent>
    </Popover>
  )
}
