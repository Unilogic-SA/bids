"use client"
import { useRef, useState, type ReactNode } from "react"
import { IconCheck, IconMinus, IconUser, IconUserPlus } from "@tabler/icons-react"
import { UserAvatar } from "@/components/account/user-avatar"
import { useOpenSettings } from "@/components/app-shell/settings-context"
import { AvatarGroup, AvatarGroupCount } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import type { TodoMember } from "@/lib/workspace/todos"
import { cn } from "@/lib/utils"
import { useBoard } from "./workspace-board"

/** Someone's name and photo, also while the team loads or after they have left. */
export const personOf = (members: TodoMember[] | null, id: string): TodoMember =>
  members?.find((member) => member.id === id) ?? { id, name: members ? "Former member" : "Someone", avatarUrl: null }

/**
 * Chooses people in this workspace. Picking one person closes the menu;
 * `several` keeps it open so more can be ticked. In a workspace of one it
 * offers an invitation.
 */
export function PeoplePicker({
  selected,
  some = [],
  several = false,
  onPick,
  trigger,
  align = "end",
  label
}: {
  selected: string[]
  /** People only some of the chosen rows have. */
  some?: string[]
  several?: boolean
  /** The person picked, or null for no one. */
  onPick: (id: string | null) => void
  trigger: ReactNode
  align?: "start" | "center" | "end"
  label: string
}) {
  const { members, failed, retry, me } = useBoard().roster
  const [open, setOpen] = useState(false)
  const openSettings = useOpenSettings()
  const anchor = useRef<HTMLButtonElement>(null)
  const alone = members !== null && members.length <= 1
  // You first: it is the one picked most.
  const people = members ? [...members].sort((a, b) => Number(b.id === me) - Number(a.id === me)) : []
  const pick = (id: string | null) => {
    if (!several) setOpen(false)
    onPick(id)
  }
  return (
    <Popover modal open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild ref={anchor}>
        {trigger}
      </PopoverTrigger>
      <PopoverContent
        align={align}
        className="w-60 gap-0 p-1"
        data-workspace-control
        onClick={(event) => event.stopPropagation()}
        onPointerDown={(event) => event.stopPropagation()}
      >
        {members === null ? (
          <div role="status" className="flex flex-col items-start gap-1 px-2 py-1.5 text-xs text-muted-foreground">
            {failed ? "Your team could not be loaded." : "Loading your team…"}
            {failed ? (
              <Button variant="link" size="sm" className="h-auto px-0 text-sm" onClick={retry}>
                Try again
              </Button>
            ) : null}
          </div>
        ) : (
          <ul className="max-h-64 overflow-y-auto" aria-label={label}>
            {several ? null : (
              <li>
                <Row checked={!selected.length && !some.length} onClick={() => pick(null)} icon={<IconUser className="size-6 p-0.5 text-muted-foreground" />} name="No one" />
              </li>
            )}
            {people.map((member) => (
              <li key={member.id}>
                <Row
                  checked={selected.includes(member.id)}
                  partly={some.includes(member.id)}
                  onClick={() => pick(member.id)}
                  icon={<UserAvatar size="sm" name={member.name} src={member.avatarUrl ?? null} />}
                  name={member.id === me ? (alone ? "Just you" : `${member.name} (you)`) : member.name}
                />
              </li>
            ))}
          </ul>
        )}
        <div className="mt-1 border-t pt-1">
          {alone ? <p className="px-2 py-1 text-xs text-muted-foreground">It’s just you in this workspace.</p> : null}
          <Button
            variant="ghost"
            className="h-7 w-full justify-start gap-2 rounded-md px-1.5 font-normal pointer-coarse:h-10"
            onClick={() => {
              setOpen(false)
              openSettings("team", anchor.current)
            }}
          >
            <IconUserPlus className="size-6 p-0.5 text-muted-foreground" />
            Invite a teammate
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

function Row({ checked, partly = false, icon, name, onClick }: { checked: boolean; partly?: boolean; icon: ReactNode; name: string; onClick: () => void }) {
  return (
    <Button type="button" variant="ghost" aria-pressed={partly ? "mixed" : checked} className="h-7 w-full justify-start gap-2 rounded-md px-1.5 font-normal pointer-coarse:h-10" onClick={onClick}>
      {icon}
      <span className="min-w-0 flex-1 truncate text-left">{name}</span>
      {checked ? <IconCheck className="text-muted-foreground" /> : partly ? <IconMinus className="text-muted-foreground" /> : null}
    </Button>
  )
}

/** What the rows chosen share: everyone's people, and those only some have. */
export function sharedPeople(rows: string[][]) {
  const everyone = [...new Set(rows.flat())]
  const selected = everyone.filter((id) => rows.every((row) => row.includes(id)))
  return { selected, some: everyone.filter((id) => !selected.includes(id)) }
}

const SHOWN = 3
/** One person with their name, several as a row of photos, or an offer to assign. */
export function PeopleSummary({ people }: { people: TodoMember[] }) {
  if (!people.length)
    return (
      <>
        <IconUserPlus />
        <span className="max-md:sr-only">Assign</span>
      </>
    )
  if (people.length === 1)
    return (
      <>
        <UserAvatar size="sm" name={people[0].name} src={people[0].avatarUrl ?? null} />
        <span className="min-w-0 truncate max-md:sr-only">{people[0].name}</span>
      </>
    )
  const shown = people.length > SHOWN + 1 ? SHOWN : SHOWN + 1
  return (
    <AvatarGroup className="-space-x-1">
      {people.slice(0, shown).map((person) => (
        <UserAvatar key={person.id} size="sm" name={person.name} src={person.avatarUrl ?? null} fallbackClassName="text-[10px] font-normal" />
      ))}
      {people.length > shown ? <AvatarGroupCount className="text-xs">+{people.length - shown}</AvatarGroupCount> : null}
    </AvatarGroup>
  )
}

/** Who is on a bid. Each tick saves on its own. */
export function BidAssignees({
  ids,
  disabled,
  title,
  onChange,
  align,
  className
}: {
  ids: string[]
  disabled?: boolean
  /** The bid's name, for screen readers. */
  title: string
  onChange: (add: string[], remove: string[]) => void
  align?: "start" | "end"
  className?: string
}) {
  const { members } = useBoard().roster
  const people = ids.map((id) => personOf(members, id))
  const names = people.map((person) => person.name).join(", ")
  return (
    <PeoplePicker
      several
      align={align}
      label={`People on ${title}`}
      selected={ids}
      onPick={(id) => {
        if (id) onChange(ids.includes(id) ? [] : [id], ids.includes(id) ? [id] : [])
      }}
      trigger={
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={disabled}
          data-workspace-control
          title={people.length > 1 ? names : undefined}
          aria-label={people.length ? `Assigned to ${names}. Change` : `Assign ${title}`}
          className={cn("max-w-full min-w-0 gap-2 px-1.5 font-normal", !people.length && "text-muted-foreground", className)}
        >
          <PeopleSummary people={people} />
        </Button>
      }
    />
  )
}
