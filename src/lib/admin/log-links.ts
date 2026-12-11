/** Labels and links for audit rows. Pure, so the log page and tests share it. */

const ACTION_LABELS: Record<string, string> = {
  "service_request.update": "Request updated",
  "admin.factor_add": "Authenticator added",
  "admin.factor_remove": "Authenticator removed",
  "admin.sign_out_others": "Other devices signed out",
  "content.view": "Customer content opened",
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
