/** Filters for the admin Requests work list, shared with tests and Home's counts. */

export const OPEN_STATUSES = ["new", "contacted", "in_progress", "waiting_on_customer"] as const

export const REQUEST_STATUS_FILTERS = [
  { value: "open", label: "Open", statuses: [...OPEN_STATUSES] },
  { value: "new", label: "New", statuses: ["new"] },
  { value: "contacted", label: "Contacted", statuses: ["contacted"] },
  { value: "in_progress", label: "In progress", statuses: ["in_progress"] },
  { value: "waiting_on_customer", label: "Waiting on customer", statuses: ["waiting_on_customer"] },
  { value: "done", label: "Done", statuses: ["done"] },
  { value: "closed", label: "Closed", statuses: ["closed"] },
  { value: "all", label: "All", statuses: null },
] as const

export type RequestStatusFilter = (typeof REQUEST_STATUS_FILTERS)[number]["value"]
export type RequestFilters = { status: RequestStatusFilter; service: string | null }

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)

/** Read ?status= and ?service= from the URL. Open requests of every service by default. */
export function parseRequestFilters(params: { status?: string | string[]; service?: string | string[] }, serviceSlugs: readonly string[]): RequestFilters {
  const status = REQUEST_STATUS_FILTERS.find((filter) => filter.value === first(params.status))?.value ?? "open"
  const service = first(params.service)
  return { status, service: service && serviceSlugs.includes(service) ? service : null }
}

/** The statuses a filter matches, or null for every status. */
export function statusesFor(filter: RequestStatusFilter): readonly string[] | null {
  return REQUEST_STATUS_FILTERS.find((item) => item.value === filter)?.statuses ?? null
}

/** A pending invitation whose email didn't go out: it failed, or a send never confirmed within a minute. */
export function invitationSendFilter(now: Date) {
  const minuteAgo = new Date(now.getTime() - 60_000).toISOString()
  return `send_status.eq.failed,send_status.eq.unknown,and(send_status.eq.sending,last_send_attempt_at.lt.${minuteAgo})`
}
