import type { CalendarFilterId } from "@/lib/calendar/items"

/**
 * One soft colour per kind of item. `light` is the same colour for a bid that
 * is only saved. Tints are mixed into the card's colour, so grid lines and
 * shaded days don't show through.
 */
export const KIND_STYLES: Record<CalendarFilterId, { fill: string; light: string; text: string }> = {
  closing: { fill: "bg-[color-mix(in_oklab,var(--primary)_10%,var(--card))]", light: "bg-[color-mix(in_oklab,var(--primary)_5%,var(--card))]", text: "text-primary dark:text-chart-1" },
  briefing: { fill: "bg-warning-subtle", light: "bg-[color-mix(in_oklab,var(--warning-subtle)_50%,var(--card))]", text: "text-warning" },
  todo: { fill: "bg-muted", light: "bg-muted", text: "text-muted-foreground" },
  holiday: { fill: "bg-foreground/5", light: "bg-foreground/5", text: "text-muted-foreground" },
  quote: { fill: "bg-success-subtle", light: "bg-success-subtle", text: "text-success" },
  next: { fill: "border-input bg-card", light: "border-input bg-card", text: "text-muted-foreground" }
}
