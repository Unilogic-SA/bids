/** The notice at the top of the site. Pure, so the banner, admin and tests share it. */

export const NOTICE_LIMIT = 200
export const NOTICE_KINDS = ["outage", "update", "special"] as const
export type NoticeKind = (typeof NOTICE_KINDS)[number]
export type Notice = { kind: NoticeKind; message: string; link: string | null; updatedAt: string }

/** A page on this site or an https address, or null when it is neither. */
export function noticeLink(value: string): string | null {
  const link = value.trim()
  if (link.length > 300 || /\s/.test(link)) return null
  if (/^\/(?![/\\])/.test(link)) return link
  return /^https:\/\//.test(link) && URL.canParse(link) ? link : null
}

/** A notice from the database or this browser's storage, or null when it isn't one. */
export function parseNotice(value: unknown): Notice | null {
  if (!value || typeof value !== "object") return null
  const { kind, message, link, updatedAt } = value as Record<string, unknown>
  if (typeof message !== "string" || !message.trim() || typeof updatedAt !== "string") return null
  return {
    kind: NOTICE_KINDS.find((known) => known === kind) ?? "update",
    message,
    link: typeof link === "string" ? noticeLink(link) : null,
    updatedAt,
  }
}
