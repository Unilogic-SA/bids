"use client"
import { IconCheck } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { CALENDAR_FILTERS, FILTER_LABELS, type CalendarFilterId } from "@/lib/calendar/items"
import { cn } from "@/lib/utils"
import { KIND_STYLES } from "./kinds"

type Show = Record<CalendarFilterId, boolean>

/** Whose dates to show, then what each colour means with a switch for showing it. `mine` is null for someone working alone. */
export function CalendarFilters({ show, done, mine, quotes, onChange }: { show: Show; done: boolean; mine: boolean | null; quotes: boolean; onChange: (next: Partial<Show & { done: boolean; mine: boolean }>) => void }) {
  return (
    <div role="group" aria-label="What to show" className="flex flex-wrap items-center gap-2">
      {mine !== null ? (
        <ToggleGroup
          type="single"
          spacing={0}
          value={mine ? "mine" : "everyone"}
          onValueChange={(value) => {
            if (value) onChange({ mine: value === "mine" })
          }}
          aria-label="Whose dates to show"
          className="h-8 rounded-lg bg-muted p-[3px]"
        >
          {(["everyone", "mine"] as const).map((value) => (
            <ToggleGroupItem
              key={value}
              value={value}
              className="h-full rounded-md! px-2.5 text-muted-foreground hover:bg-transparent hover:text-foreground data-[state=on]:bg-card data-[state=on]:text-foreground data-[state=on]:shadow-2xs"
            >
              {value === "mine" ? "Mine" : "Everyone"}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      ) : null}
      {CALENDAR_FILTERS.filter((id) => quotes || id !== "quote").map((id) => (
        <Chip key={id} on={show[id]} className={cn("border-transparent", KIND_STYLES[id].fill)} dot={KIND_STYLES[id].text} onChange={(on) => onChange({ [id]: on })}>
          {FILTER_LABELS[id]}
        </Chip>
      ))}
      {show.todo ? (
        <Chip on={done} className="border-transparent bg-muted" onChange={(on) => onChange({ done: on })}>
          Show done
        </Chip>
      ) : null}
    </div>
  )
}

/** Filled with its colour and ticked when on; outlined and quiet when off. */
function Chip({ on, className, dot, onChange, children }: { on: boolean; className: string; dot?: string; onChange: (on: boolean) => void; children: string }) {
  return (
    <Button type="button" variant={on ? "ghost" : "outline"} size="sm" aria-pressed={on} onClick={() => onChange(!on)} className={cn("rounded-full font-normal", on ? className : "text-muted-foreground")}>
      {on ? <IconCheck aria-hidden="true" className={dot} /> : null}
      {children}
    </Button>
  )
}
