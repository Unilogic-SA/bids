import type { ServiceSide } from "./status"

/** What the shared space reads, the same for the customer and the team (public.service_thread). */
export type ServiceFile = { id: string; name: string; mime: string; size: number }
export type ServiceMessage = {
  id: string
  clientId: string | null
  at: string
  sender: "customer" | "team" | "system"
  kind: "text" | "quote" | "status"
  body: string
  quoteId: string | null
  status: string | null
  files: ServiceFile[]
}
export type ServiceQuote = {
  id: string
  at: string
  amountCents: number
  summary: string
  status: "sent" | "accepted" | "declined" | "replaced"
  respondedAt: string | null
}
export type ServicePerson = { name: string | null; avatarUrl: string | null }
export type ServiceSpace = {
  id: string
  slug: string
  status: string
  createdAt: string
  contactName: string
  companyName: string
  note: string
  details: Record<string, unknown>
  tender: { ocid: string; title: string | null; reference: string | null; buyer: string | null; closingAt: string | null } | null
  chatOpen: boolean
  lastCustomerAt: string
  lastTeamAt: string | null
  customerReadAt: string | null
  person: ServicePerson | null
}
export type ServiceThread = {
  request: ServiceSpace
  messages: ServiceMessage[]
  /** There are older messages than the first one here. */
  earlier: boolean
  quotes: ServiceQuote[]
  asOf: string
}

/** A request in the customer's list (public.list_my_service_requests). */
export type MyServiceRequest = {
  id: string
  slug: string
  status: string
  createdAt: string
  activeAt: string
  unread: boolean
  lastCustomerAt: string
  lastTeamAt: string | null
  tenderTitle: string | null
  details: Record<string, unknown>
  last: { sender: ServiceMessage["sender"]; kind: ServiceMessage["kind"]; body: string; at: string } | null
}

/** Puts new or older messages into a list, once each, in the order they were sent. */
export function mergeMessages(current: ServiceMessage[], incoming: ServiceMessage[]) {
  if (!incoming.length) return current
  const byId = new Map(current.map((message) => [message.id, message]))
  let changed = false
  for (const message of incoming) {
    if (!byId.has(message.id)) changed = true
    else if (byId.get(message.id)!.files.length !== message.files.length) changed = true
    byId.set(message.id, message)
  }
  if (!changed) return current
  // A stable sort: messages stored in the same instant keep the order they arrived in.
  return [...byId.values()].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))
}

/** The moment to read from next: the newest message we already have. */
export const latestAt = (messages: ServiceMessage[]) => messages.at(-1)?.at ?? null

/**
 * Where the page of older messages ends: just after the first one we have, so
 * others stored in the same instant come along. mergeMessages drops the repeats.
 */
export const earlierThan = (first: ServiceMessage) => new Date(Date.parse(first.at) + 1).toISOString()

const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Johannesburg" })
const GROUP_GAP_MS = 5 * 60_000

export type ThreadRow =
  | { type: "day"; key: string; at: string }
  | { type: "event"; key: string; message: ServiceMessage }
  /** One or more messages in a row from the same side. */
  | { type: "group"; key: string; sender: "customer" | "team"; messages: ServiceMessage[] }

/** Day dividers, status lines and runs of messages, ready to draw. */
export function threadRows(messages: ServiceMessage[]): ThreadRow[] {
  const rows: ThreadRow[] = []
  let day = ""
  for (const message of messages) {
    const date = dayKey.format(new Date(message.at))
    if (date !== day) {
      day = date
      rows.push({ type: "day", key: `day-${date}`, at: message.at })
    }
    if (message.sender === "system") {
      // The quote itself already says a quote was sent.
      if (message.status !== "quoted") rows.push({ type: "event", key: message.id, message })
      continue
    }
    const last = rows.at(-1)
    const previous = last?.type === "group" && last.sender === message.sender ? last.messages.at(-1)! : null
    if (last?.type === "group" && previous && Date.parse(message.at) - Date.parse(previous.at) < GROUP_GAP_MS) last.messages.push(message)
    // The sender's own id, so a message keeps its place on screen once the server has it.
    else rows.push({ type: "group", key: message.clientId ?? message.id, sender: message.sender, messages: [message] })
  }
  return rows
}

/** How often to look for new messages: often during a conversation, rarely when it goes quiet. */
export function pollDelay(sinceActivityMs: number) {
  if (sinceActivityMs < 2 * 60_000) return 5_000
  if (sinceActivityMs < 10 * 60_000) return 15_000
  return 45_000
}

export const otherSide = (side: ServiceSide): ServiceSide => (side === "customer" ? "team" : "customer")
