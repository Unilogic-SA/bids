/** Labels and links for audit rows. Pure, so the log page and tests share it. */

const ACTION_LABELS: Record<string, string> = {
  "service_request.update": "Request updated",
  "admin.factor_add": "Authenticator added",
  "admin.factor_remove": "Authenticator removed",
  "admin.sign_out_others": "Other devices signed out",
  "content.view": "Customer content opened",
  "content.publish": "Content published",
  "content.publish_status": "Publish moved on",
  "content.copy_save": "Site copy saved",
  "content.guide_save": "Guide saved",
  "content.guide_unpublish": "Guide set to come off the site",
  "content.guide_discard": "Guide changes discarded",
  "content.image_upload": "Image uploaded",
  "content.image_delete": "Image set to come off the site",
  "person.rename": "Name changed",
  "person.suspend": "Account suspended",
  "person.restore": "Account restored",
  "workspace.rename": "Workspace renamed",
  "workspace.quotes": "Quotes turned on or off",
  "workspace.invitation_cancel": "Invitation cancelled",
  "workspace.invitation_resend": "Invitation sent again",
  "workspace.member_remove": "Member removed",
  "tenders.refresh": "Tender refresh requested",
  "tender.hide": "Tender hidden",
  "tender.unhide": "Tender shown again",
  "tender.correct": "Tender corrected",
}

export function adminActionLabel(action: string) {
  return ACTION_LABELS[action] ?? action
}

/** Where a target lives in admin, once its page exists. */
export function adminTargetHref(targetType: string, targetId: string | null): string | null {
  if (!targetId) return null
  const id = encodeURIComponent(targetId)
  switch (targetType) {
    case "service_request":
      return `/admin/requests?request=${id}`
    case "service_request_list":
      return "/admin/requests"
    case "content_copy":
      return "/admin/content/copy"
    case "tenders":
      return "/admin/tenders"
    case "tender":
      return `/admin/tenders/${id}`
    case "workspace":
      return `/admin/workspaces/${id}`
    case "person":
      return `/admin/people/${id}`
    case "content_image":
      return "/admin/content/images"
    case "content_guide":
      return `/admin/content/guides/${id}`
    case "content":
    case "content_publish":
      return "/admin/content/publish"
    case "admin_factor":
    case "admin_user":
      return "/admin/security"
    default:
      return null
  }
}

/** A filter value from the query string, only when it looks like an action name. */
export function parseActionFilter(value: string | string[] | undefined): string | null {
  const raw = Array.isArray(value) ? value[0] : value
  return raw && /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(raw) && raw.length <= 80 ? raw : null
}

export type AdminTargetFilter = { targetType: string; targetId: string }

const TARGET_TYPE = /^[a-z][a-z0-9_]{0,39}$/

/** A "type:id" target filter from the query string, or null when it isn't one. */
export function parseTargetFilter(value: string | string[] | undefined): AdminTargetFilter | null {
  const raw = Array.isArray(value) ? value[0] : value
  if (!raw || raw.length > 241) return null
  const split = raw.indexOf(":")
  if (split < 1) return null
  const targetType = raw.slice(0, split)
  const targetId = raw.slice(split + 1)
  if (!TARGET_TYPE.test(targetType) || !targetId || targetId.length > 200 || /[\u0000-\u001f]/.test(targetId)) return null
  return { targetType, targetId }
}

/** The log, showing only rows about one target. */
export function adminLogHrefForTarget(targetType: string, targetId: string) {
  return `/admin/log?target=${encodeURIComponent(`${targetType}:${targetId}`)}`
}
