"use client"
import { IconPlus } from "@tabler/icons-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { agendaParts, isLate, KIND_LABELS, type CalendarItem } from "@/lib/calendar/items"
import { dayHeading, longDay, viewRange } from "@/lib/calendar/range"
import { addDays } from "@/lib/workspace/todo-dates"
import { cn } from "@/lib/utils"
import { KIND_STYLES } from "./kinds"
import { TodoPerson, TodoTick } from "./todo-parts"

/** Days as headings from the first one forward, with empty days left out. */
export function CalendarAgenda({ from, today, items, holidays, onOpen, onDone, onAdd }: { from: string; today: string; items: CalendarItem[]; holidays: boolean; onOpen: (item: CalendarItem) => void; onDone: (item: CalendarItem, done: boolean) => void; onAdd: (day: string) => void }) {
  const range = viewRange("agenda", from)
  const parts = agendaParts(items, range, today, holidays)
  const last = addDays(range.to, -1)
  return (
    <div className="divide-y rounded-xl bg-card ring-1 ring-border">
      {parts.map((part) =>
        part.type === "quiet" ? (
          <Quiet key={`until-${part.until}`}>Nothing due until {longDay(part.until, today)}</Quiet>
        ) : (
          <section key={part.day} aria-labelledby={`day-${part.day}`} className={cn("grid gap-x-6 px-4 py-3 md:grid-cols-[11rem_1fr]", part.holiday && "bg-muted/50")}>
            <DayHeading day={part.day} today={today} onAdd={() => onAdd(part.day)} />
            <ul className="min-w-0">
              {part.holiday ? (
                <li className="flex items-start gap-3 py-1.5">
                  <span className="w-10 shrink-0" />
                  <span className="flex min-w-0 flex-1 flex-col gap-x-3 gap-y-1 sm:flex-row">
                    <Badge variant="secondary" className={cn("sm:w-18", KIND_STYLES.holiday.fill, KIND_STYLES.holiday.text)}>
                      Holiday
                    </Badge>
                    <span className="text-sm/5">{part.holiday}</span>
                  </span>
                </li>
              ) : null}
              {part.items.map((item) => (
                <li key={item.id}>
                  {item.todo ? (
                    <AgendaTodo item={item} late={isLate(item, today)} onOpen={() => onOpen(item)} onDone={(done) => onDone(item, done)} />
                  ) : (
                    <AgendaItem item={item} onOpen={() => onOpen(item)} />
                  )}
                </li>
              ))}
            </ul>
          </section>
        )
      )}
      <Quiet>{`Nothing ${items.length ? "else " : ""}due up to ${longDay(last, today)}`}</Quiet>
    </div>
  )
}

const Quiet = ({ children }: { children: React.ReactNode }) => <p className="px-4 py-3 text-sm text-muted-foreground">{children}</p>

function DayHeading({ day, today, onAdd }: { day: string; today: string; onAdd: () => void }) {
  const heading = dayHeading(day, today)
  return (
    <div className="flex items-start justify-between gap-2 md:justify-start md:gap-1">
      <h3 id={`day-${day}`} className="py-1.5 text-sm font-medium">
        {heading.name} <span className="font-normal text-muted-foreground">{heading.date}</span>
      </h3>
      <Button type="button" variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={`Add a to-do on ${longDay(day, today)}`} onClick={onAdd}>
        <IconPlus />
      </Button>
    </div>
  )
}

const ROW = "-mx-2 flex items-start gap-3 rounded-lg px-2 py-1.5 hover:bg-muted"

/** The tick sits where the time does; the rest of the row opens the bid at its to-dos. */
function AgendaTodo({ item, late, onOpen, onDone }: { item: CalendarItem; late: boolean; onOpen: () => void; onDone: (done: boolean) => void }) {
  const style = KIND_STYLES.todo
  return (
    <div className={cn(ROW, "relative")}>
      <span className="flex w-10 shrink-0 pt-0.5">
        <TodoTick item={item} onDone={onDone} className="z-10 pointer-coarse:size-5" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-x-3 gap-y-1 sm:flex-row">
        <Badge variant="secondary" className={cn("sm:w-18", style.fill, style.text)}>
          {KIND_LABELS.todo}
        </Badge>
        <span className="min-w-0 flex-1 text-sm/5">
          <button
            type="button"
            onClick={onOpen}
            className={cn("line-clamp-2 cursor-pointer text-left outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-[3px] focus-visible:after:ring-ring/50", late && "text-destructive", item.todo?.done && "text-muted-foreground line-through")}
          >
            {item.title}
          </button>
          <span className="line-clamp-1 text-xs/5 text-muted-foreground">{item.about}</span>
        </span>
      </span>
      <TodoPerson item={item} className="size-6" fallbackClassName="text-[0.625rem]" />
    </div>
  )
}

function AgendaItem({ item, onOpen }: { item: CalendarItem; onOpen: () => void }) {
  const style = KIND_STYLES[item.kind]
  const details = [item.about, item.venue].filter(Boolean).join(" · ")
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(ROW, "w-[calc(100%+1rem)] cursor-pointer text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50")}
    >
      <span className="w-10 shrink-0 text-sm/5 tabular-nums">{item.time}</span>
      <span className="flex min-w-0 flex-1 flex-col gap-x-3 gap-y-1 sm:flex-row">
        <Badge variant="secondary" className={cn("sm:w-18", item.saved ? style.light : style.fill, style.text)}>
          {KIND_LABELS[item.kind]}
        </Badge>
        <span className="min-w-0 flex-1 text-sm/5">
          <span className={cn("line-clamp-2", item.saved && "text-muted-foreground")}>{item.title}</span>
          {item.compulsory || details ? (
            <span className="block text-xs/5 text-muted-foreground">
              {item.compulsory ? <span className={cn("font-medium", style.text)}>Compulsory{details ? " · " : ""}</span> : null}
              {details}
            </span>
          ) : null}
        </span>
      </span>
    </button>
  )
}
