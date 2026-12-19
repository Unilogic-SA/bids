import type { CalendarKind } from "@/lib/calendar/items"

/** One soft colour per kind of item. `light` is the same colour for a bid that is only saved. */
export const KIND_STYLES: Record<CalendarKind, { fill: string; light: string; text: string }> = {
  closing: { fill: "bg-primary/10", light: "bg-primary/5", text: "text-primary dark:text-chart-1" },
  briefing: { fill: "bg-warning-subtle", light: "bg-warning-subtle/50", text: "text-warning" },
  todo: { fill: "bg-muted", light: "bg-muted", text: "text-muted-foreground" }
}
