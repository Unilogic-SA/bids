import type { CalendarKind } from "@/lib/calendar/items"

/**
 * One soft colour per kind of item: a name in the month, a dot on a phone's
 * month, and the word beside the same dot under it, which explains them.
 */
export const KIND_STYLES: Record<CalendarKind, { fill: string; text: string; dot: string }> = {
  closing: { fill: "bg-[color-mix(in_oklab,var(--primary)_10%,var(--card))] dark:bg-[color-mix(in_oklab,var(--primary)_35%,var(--card))]", text: "text-primary dark:text-chart-1", dot: "bg-primary dark:bg-chart-1" },
  briefing: { fill: "bg-warning-subtle", text: "text-warning", dot: "bg-warning" }
}
