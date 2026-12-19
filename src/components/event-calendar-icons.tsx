import { IconChevronLeft, IconChevronRight, IconX } from "@tabler/icons-react"

export function EventCalendarPrevIcon() {
  return <IconChevronLeft aria-hidden="true" />
}

export function EventCalendarNextIcon() {
  return <IconChevronRight aria-hidden="true" />
}

export function EventCalendarCloseIcon() {
  return <IconX aria-hidden="true" className="size-4 text-muted-foreground group-hover:text-foreground" />
}
