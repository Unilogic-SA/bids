import type { CalendarKind } from "@/lib/calendar/items"

/**
 * One soft colour per kind of item: a name in the month, a dot on a phone's
 * month, and the word beside the same dot in the list, which explains them.
 */
export const KIND_STYLES: Record<CalendarKind | "late", { fill: string; text: string; dot: string }> = {
  closing: { fill: "bg-[color-mix(in_oklab,var(--primary)_10%,var(--card))] dark:bg-[color-mix(in_oklab,var(--primary)_35%,var(--card))]", text: "text-primary dark:text-chart-1", dot: "bg-primary dark:bg-chart-1" },
  briefing: { fill: "bg-warning-subtle", text: "text-warning", dot: "bg-warning" },
  todo: { fill: "bg-muted", text: "text-muted-foreground", dot: "bg-muted-foreground/60" },
  late: { fill: "bg-destructive/10", text: "text-destructive", dot: "bg-destructive" }
}
