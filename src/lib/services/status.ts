/** Where a request stands, in the words each side sees. No React, so both can use it. */
export const SERVICE_STATUSES = ["new", "contacted", "quoted", "in_progress", "waiting_on_customer", "done", "closed"] as const
export type ServiceStatus = (typeof SERVICE_STATUSES)[number]
export const isServiceStatus = (value: unknown): value is ServiceStatus => SERVICE_STATUSES.some((status) => status === value)

export type StatusTone = "muted" | "info" | "warning" | "success"

type Wording = {
  tone: StatusTone
  /** The customer's label, what it means for them, and the line in the chat when it changes. */
  customer: string
  next: string
  event: string
  /** The team's label. */
  team: string
}

const WORDS: Record<ServiceStatus, Wording> = {
  new: {
    tone: "info",
    customer: "Received",
    next: "We'll reply here within one working day.",
    event: "Request received",
    team: "New",
  },
  contacted: {
    tone: "info",
    customer: "In review",
    next: "We're looking at what you need. Send us anything that will help.",
    event: "We're reviewing your request",
    team: "In review",
  },
  quoted: {
    tone: "warning",
    customer: "Quote ready",
    next: "Check the quote. We start as soon as you accept it.",
    event: "Quote sent",
    team: "Quote sent",
  },
  in_progress: {
    tone: "info",
    customer: "In progress",
    next: "We're working on it. Updates show up in the chat.",
    event: "Work started",
    team: "In progress",
  },
  waiting_on_customer: {
    tone: "warning",
    customer: "Waiting on you",
    next: "We need something from you. Check the latest message.",
    event: "Waiting on you",
    team: "Waiting on customer",
  },
  done: {
    tone: "success",
    customer: "Done",
    next: "All finished. You can still message us here.",
    event: "Finished",
    team: "Done",
  },
  closed: {
    tone: "muted",
    customer: "Closed",
    next: "This request is closed. Message us if you need to pick it up again.",
    event: "Request closed",
    team: "Closed",
  },
}

export type ServiceSide = "customer" | "team"

const words = (status: string) => (isServiceStatus(status) ? WORDS[status] : WORDS.new)
export const statusTone = (status: string) => words(status).tone
export const statusLabel = (status: string, side: ServiceSide) => words(status)[side]
export const statusNext = (status: string) => words(status).next
export const statusEvent = (status: string, side: ServiceSide) =>
  side === "customer" ? words(status).event : `Moved to ${words(status).team.toLowerCase()}`

export const isFinished = (status: string) => status === "done" || status === "closed"

/** The stages every request goes through. A payment step would sit after the quote. */
export const SERVICE_STAGES = ["Requested", "Review", "Quote", "Work", "Done"] as const

/** How far a request is, as an index into SERVICE_STAGES. */
export function stageIndex(status: string, quoteAccepted: boolean) {
  if (status === "done" || status === "closed") return 4
  if (status === "in_progress" || quoteAccepted) return 3
  if (status === "quoted") return 2
  if (status === "contacted" || status === "waiting_on_customer") return 1
  return 0
}
