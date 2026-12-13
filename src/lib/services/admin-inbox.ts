/** The requests inbox's tabs and address. Pure, so the page, its links and tests share it. */
export const INBOX_VIEWS = [
  { value: "open", label: "Open" },
  { value: "reply", label: "Needs reply" },
  { value: "waiting", label: "With customer" },
  { value: "done", label: "Finished" },
  { value: "all", label: "All" },
] as const
export type InboxView = (typeof INBOX_VIEWS)[number]["value"]

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? ""

export function parseInboxFilter(params: Record<string, string | string[] | undefined>) {
  const view = INBOX_VIEWS.find((item) => item.value === one(params.view))?.value ?? "open"
  const page = Number(one(params.page))
  return { view, query: one(params.q).trim().slice(0, 100), page: Number.isInteger(page) && page > 0 && page < 1000 ? page : 1 }
}

export function inboxHref(filter: { view?: InboxView; query?: string; page?: number }) {
  const params = new URLSearchParams()
  if (filter.view && filter.view !== "open") params.set("view", filter.view)
  if (filter.query) params.set("q", filter.query)
  if (filter.page && filter.page > 1) params.set("page", String(filter.page))
  const search = params.toString()
  return `/admin/requests${search ? `?${search}` : ""}`
}

/** How long someone has been waiting, short enough for a list: "5 min", "3 hours", "2 days". */
export function waited(since: string, now = Date.now()) {
  const minutes = Math.max(0, Math.floor((now - Date.parse(since)) / 60_000))
  if (minutes < 1) return "just now"
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return hours === 1 ? "1 hour" : `${hours} hours`
  const days = Math.floor(hours / 24)
  return days === 1 ? "1 day" : `${days} days`
}

/** We promise a reply within one working day, so a day's wait is late. */
export const isLate = (since: string, now = Date.now()) => now - Date.parse(since) >= 24 * 60 * 60_000
