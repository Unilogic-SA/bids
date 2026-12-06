export type ActivityKind = "deadline" | "cancelled" | "closing" | "briefing"
export type ActivityReason = {
  key: string
  kind: ActivityKind
  payload: { previous?: string; current?: string; status?: string; closingAt?: string; passed?: boolean; briefingAt?: string }
  unread: boolean
  detectedAt: string
  snoozedUntil: string | null
}
export type ActivityItem = {
  bidId: string
  title: string
  reference: string | null
  unread: boolean
  detectedAt: string
  reasons: ActivityReason[]
}
export const LEAD_HOURS = [24, 72, 168] as const
export type LeadHours = (typeof LEAD_HOURS)[number]
export type ActivityPreferences = {
  /** Closing date changes on saved tenders. */
  changes: boolean
  /** Cancellations and withdrawals. */
  cancellations: boolean
  /** Closing deadline reminders. */
  reminders: boolean
  /** Compulsory briefing reminders. */
  briefings: boolean
  /** How far ahead closing and briefing reminders appear. */
  leadHours: LeadHours
}
export const DEFAULT_PREFERENCES: ActivityPreferences = { changes: true, cancellations: true, reminders: true, briefings: true, leadHours: 24 }
export type ActivityPage = {
  items: ActivityItem[]
  total: number
  unread: number
  page: number
  /** Server time the list was built; "Mark all as read" covers only what was shown. */
  asOf: string
  preferences: ActivityPreferences
}
export type ActivityAction = "read" | "dismiss"
/** Tells every open bell to refresh after something changed elsewhere (settings, another tab's action). */
export const ACTIVITY_CHANGED_EVENT = "openbids:activity-changed"

export type ActivityTone = "destructive" | "warning" | "muted"
export type ActivityMessage = { title: string; detail: string; action: string; tone: ActivityTone }

const DATE = new Intl.DateTimeFormat("en-ZA", {
  timeZone: "Africa/Johannesburg", weekday: "short", day: "numeric", month: "short",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
})
function date(value?: string) {
  if (!value || !Number.isFinite(Date.parse(value))) return "a date not supplied"
  return DATE.format(new Date(value)) + " SAST"
}

/** "in 5 hours", "in 3 days"; coarse on purpose so the list does not tick. */
export function until(value: string | undefined, now = Date.now()) {
  const target = Date.parse(value || "")
  if (!Number.isFinite(target)) return ""
  const minutes = Math.round((target - now) / 60000)
  if (minutes < 60) return minutes <= 1 ? "in a minute" : `in ${minutes} minutes`
  const hours = Math.round(minutes / 60)
  if (hours < 36) return hours === 1 ? "in 1 hour" : `in ${hours} hours`
  return `in ${Math.round(hours / 24)} days`
}

/** "5m", "3h", "2d": when a change was detected. */
export function ago(value: string, now = Date.now()) {
  const minutes = Math.max(0, Math.floor((now - Date.parse(value)) / 60000))
  if (!Number.isFinite(minutes)) return ""
  if (minutes < 1) return "now"
  if (minutes < 60) return `${minutes}m`
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)}h`
  return `${Math.floor(minutes / 1440)}d`
}

export function activityMessage(reason: ActivityReason, now = Date.now()): ActivityMessage {
  const p = reason.payload
  if (reason.kind === "cancelled") return {
    title: p.status === "withdrawn" ? "Tender withdrawn" : "Tender cancelled",
    detail: "The buyer reports this tender is no longer going ahead. Stop work or archive the bid.",
    action: "Review bid",
    tone: "destructive",
  }
  if (reason.kind === "deadline") {
    const earlier = Date.parse(p.current || "") < Date.parse(p.previous || "")
    return {
      title: earlier ? "Closing date moved earlier" : "Closing date extended",
      detail: `Now closes ${date(p.current)}. Was ${date(p.previous)}.`,
      action: "Review new date",
      tone: earlier ? "warning" : "muted",
    }
  }
  if (reason.kind === "briefing") return {
    title: `Compulsory briefing ${until(p.briefingAt, now)}`,
    detail: `${date(p.briefingAt)}. You can’t bid without attending.`,
    action: "Open bid",
    tone: "warning",
  }
  return p.passed ? {
    title: "Closing time has passed",
    detail: `Closed ${date(p.closingAt)}. Record your submission or archive the bid.`,
    action: "Record outcome",
    tone: "warning",
  } : {
    title: `Closes ${until(p.closingAt, now)}`,
    detail: `Submissions close ${date(p.closingAt)}.`,
    action: "Open bid",
    tone: "warning",
  }
}
export function activityBidHref(bidId: string) {
  return "/workspace?bid=" + encodeURIComponent(bidId)
}
export function leadLabel(hours: LeadHours) {
  return hours === 24 ? "1 day before" : hours === 72 ? "3 days before" : "1 week before"
}
