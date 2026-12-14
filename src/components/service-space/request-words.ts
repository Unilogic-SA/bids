import { describeAnswers } from "@/lib/services/questions"
import { statusEvent, type ServiceSide } from "@/lib/services/status"
import type { ServiceMessage } from "@/lib/services/thread"

/** What tells one request from the next: the tender, or what we were asked to check. */
export function requestSubject(request: { slug: string; details: Record<string, unknown>; tenderTitle?: string | null }) {
  if (request.tenderTitle) return request.tenderTitle
  const rows = describeAnswers(request.slug, request.details)
  const row = rows.find((item) => item.label === "Tender" || item.label === "To check") ?? rows[0]
  return row ? row.values.join(", ") : ""
}

/** The latest thing that happened, in one line. */
export function lastLine(last: Pick<ServiceMessage, "sender" | "kind" | "body"> | null, status: string, side: ServiceSide) {
  if (!last || last.kind === "status") return statusEvent(status, side)
  const text = last.kind === "quote" ? "Sent a quote" : last.body.trim() || "Sent a file"
  return last.sender === side ? `You: ${text}` : text
}
