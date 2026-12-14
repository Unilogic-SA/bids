"use client"
import { useState } from "react"
import { toast } from "sonner"
import { IconArrowDown, IconArrowUp, IconDots, IconPlus, IconTrash } from "@tabler/icons-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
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
import { Input } from "@/components/ui/input"
import { focusOnOpen } from "@/lib/focus"
import { saveStatuses } from "@/lib/workspace/status-actions"
import {
  canRemoveStatus,
  MAX_STATUSES,
  newStatusId,
  nextStatusColor,
  replacementFor,
  sortStatuses,
  STATUS_COLOR_LABELS,
  STATUS_COLORS,
  STATUS_LABEL_LIMIT,
  STATUS_SECTIONS,
  statusProblems,
  type Status,
  type StatusColor,
  type StatusKind,
  type StatusList
} from "@/lib/workspace/statuses"
import { StatusDot } from "./stage-presentation"
import { useWorkspace } from "./workspace-provider"

const WHY_KEPT: Record<StatusKind, Record<string, string>> = {
  bid: { saved: "Saved tenders start here, so it stays.", submitted: "Recorded submissions go here, so it stays." },
  todo: { todo: "New to-dos start here, so it stays.", done: "Finished to-dos go here, so it stays." }
}
const same = (a: Status[], b: Status[]) =>
  a.length === b.length && a.every((status, index) => status.id === b[index].id && status.label.trim() === b[index].label && status.color === b[index].color)

/**
 * The workspace's own statuses for bids or to-dos: rename, recolour, reorder,
 * add and delete. Nothing changes for anyone until Save.
 */
export function StatusEditor({ kind, list, onClose, onSaved }: { kind: StatusKind; list: StatusList; onClose: () => void; onSaved: (list: StatusList) => void }) {
  const { companyId, trackOperation } = useWorkspace()
  // What the edits started from, so a list someone else saves meanwhile isn't overwritten.
  const [base, setBase] = useState(list)
  const [draft, setDraft] = useState<Status[]>(list.statuses)
  const [added, setAdded] = useState<string | null>(null)
  const [checked, setChecked] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [latest, setLatest] = useState<StatusList | null>(null)
  const things = kind === "bid" ? "Bids" : "To-dos"
  const problems = statusProblems(draft)
  const ordered = sortStatuses(kind, draft)
  const changed = !same(ordered, base.statuses)
  const removed = base.statuses.filter((status) => !draft.some((left) => left.id === status.id))
  const full = draft.length >= MAX_STATUSES

  const change = (id: string, next: Partial<Status>) => setDraft((current) => current.map((status) => (status.id === id ? { ...status, ...next } : status)))
  function move(status: Status, by: -1 | 1) {
    const section = STATUS_SECTIONS[kind].find((part) => part.groups.includes(status.group))!
    const rows = ordered.filter((row) => section.groups.includes(row.group))
    const from = rows.findIndex((row) => row.id === status.id)
    rows.splice(from + by, 0, ...rows.splice(from, 1))
    setDraft([...ordered.filter((row) => !section.groups.includes(row.group)), ...rows])
  }
  function add(group: string) {
    const status: Status = { id: newStatusId(), label: "", color: nextStatusColor(draft), group }
    setAdded(status.id)
    setDraft((current) => [...current, status])
  }
  async function save() {
    if (Object.keys(problems).length) return setChecked(true)
    if (saving || !companyId) return
    setSaving(true)
    setError("")
    const result = await trackOperation(saveStatuses(companyId, kind, ordered, base.version)).catch(() => null)
    setSaving(false)
    if (result?.ok) {
      onSaved(result.list)
      toast.success("Statuses saved")
      return onClose()
    }
    setError(result?.message ?? "Your statuses couldn’t be saved. Try again.")
    if (result?.latest) setLatest(result.latest)
  }
  function showLatest(theirs: StatusList) {
    setBase(theirs)
    setDraft(theirs.statuses)
    onSaved(theirs)
    setLatest(null)
    setError("")
  }

  return (
    <Dialog open onOpenChange={(open) => (open || saving ? undefined : onClose())}>
      <DialogContent className="sm:max-w-md" onOpenAutoFocus={(event) => event.preventDefault()}>
        <DialogHeader className="pr-8">
          <DialogTitle>{kind === "bid" ? "Edit bid statuses" : "Edit to-do statuses"}</DialogTitle>
          <DialogDescription>Make them match how your company works. Everyone in this workspace sees them.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-5">
          {STATUS_SECTIONS[kind].map((section) => {
            const rows = ordered.filter((status) => section.groups.includes(status.group))
            return (
              <section key={section.label} aria-label={section.label} className="flex flex-col gap-1.5">
                <h3 className="text-xs font-medium text-muted-foreground">{section.label}</h3>
                <ul className="flex flex-col gap-1.5">
                  {rows.map((status, index) => {
                    const problem = checked || status.label.trim() ? problems[status.id] : undefined
                    const name = status.label.trim() || "new status"
                    return (
                      <li key={status.id}>
                        <div className="flex items-center gap-1.5">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button type="button" variant="outline" size="icon" disabled={saving} aria-label={`Colour of ${name}: ${STATUS_COLOR_LABELS[status.color]}`}>
                                <StatusDot color={status.color} className="size-3" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent className="w-36">
                              <DropdownMenuRadioGroup value={status.color} onValueChange={(color) => change(status.id, { color: color as StatusColor })}>
                                {STATUS_COLORS.map((color) => (
                                  <DropdownMenuRadioItem key={color} value={color} className="gap-2 pointer-coarse:min-h-10">
                                    <StatusDot color={color} />
                                    {STATUS_COLOR_LABELS[color]}
                                  </DropdownMenuRadioItem>
                                ))}
                              </DropdownMenuRadioGroup>
                            </DropdownMenuContent>
                          </DropdownMenu>
                          <Input
                            ref={status.id === added ? focusOnOpen : undefined}
                            aria-label={`Name of ${name}`}
                            aria-invalid={Boolean(problem) || undefined}
                            aria-describedby={problem ? `status-${status.id}` : undefined}
                            value={status.label}
                            placeholder="Status name"
                            maxLength={STATUS_LABEL_LIMIT}
                            disabled={saving}
                            autoComplete="off"
                            enterKeyHint="done"
                            onChange={(event) => change(status.id, { label: event.target.value })}
                          />
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button type="button" variant="ghost" size="icon" disabled={saving} className="text-muted-foreground" aria-label={`More for ${name}`}>
                                <IconDots />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-52">
                              <DropdownMenuItem className="pointer-coarse:min-h-10" disabled={index === 0} onSelect={() => move(status, -1)}>
                                <IconArrowUp />
                                Move up
                              </DropdownMenuItem>
                              <DropdownMenuItem className="pointer-coarse:min-h-10" disabled={index === rows.length - 1} onSelect={() => move(status, 1)}>
                                <IconArrowDown />
                                Move down
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              {canRemoveStatus(kind, draft, status) ? (
                                <DropdownMenuItem
                                  variant="destructive"
                                  className="pointer-coarse:min-h-10"
                                  onSelect={() => setDraft((current) => current.filter((row) => row.id !== status.id))}
                                >
                                  <IconTrash />
                                  Delete
                                </DropdownMenuItem>
                              ) : (
                                <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
                                  {WHY_KEPT[kind][status.id] ?? "One status in progress always stays."}
                                </DropdownMenuLabel>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                        {problem ? (
                          <p id={`status-${status.id}`} className="mt-1 pl-10.5 text-xs text-destructive">
                            {problem}
                          </p>
                        ) : null}
                      </li>
                    )
                  })}
                </ul>
                <Button type="button" variant="ghost" size="sm" disabled={saving || full} className="self-start text-muted-foreground" onClick={() => add(section.add)}>
                  <IconPlus data-icon="inline-start" />
                  Add status
                </Button>
              </section>
            )
          })}
          {removed.length ? (
            <div role="status" className="flex flex-col gap-1 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
              {removed.map((status) => (
                <p key={status.id} className="wrap-anywhere">
                  {things} on “{status.label}” move to “{replacementFor(kind, [...draft, status], status)?.label.trim() || "the new status"}” when you save.
                </p>
              ))}
            </div>
          ) : null}
          {error ? (
            <Alert variant="destructive">
              <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
                {error}
                {latest ? (
                  <Button type="button" size="sm" variant="outline" className="text-foreground" onClick={() => showLatest(latest)}>
                    Show the new list
                  </Button>
                ) : null}
              </AlertDescription>
            </Alert>
          ) : null}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" disabled={saving || !changed || Boolean(latest)} onClick={() => void save()}>
            {saving ? "Saving…" : "Save statuses"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
