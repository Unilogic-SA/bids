/** Set on every function adminAction builds, so a test can prove no admin write skips the guard. */
export const ADMIN_ACTION_MARK = Symbol.for("openbid.adminAction")

export function isAdminAction(value: unknown): boolean {
  return typeof value === "function" && typeof (value as unknown as Record<symbol, unknown>)[ADMIN_ACTION_MARK] === "string"
}
