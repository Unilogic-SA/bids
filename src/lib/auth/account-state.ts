export type AccountIdentity = { id: string; email: string }
export type AccountWorkspace = { id: string; name: string | null; role: "owner" | "member"; quotesEnabled?: boolean }
export type AccountSnapshot =
  | { status: "signed-out" }
  | { status: "unavailable"; message: string; user?: AccountIdentity }
  | { status: "signed-in"; user: AccountIdentity; profile: { displayName: string | null; avatarUrl: string | null }; workspace: AccountWorkspace; workspaces: AccountWorkspace[]; invitationsEnabled: boolean }
export type AccountState = AccountSnapshot | { status: "loading" }

export type CustomerActionState = {
  status: "idle" | "error" | "confirmation" | "sent" | "unavailable" | "success"
  message: string
  email: string
  resendAfter?: number
  /** Email-code sign-in only: the account was created by this sign-in (best effort, for the funnel). */
  newAccount?: boolean
}
export const initialCustomerActionState: CustomerActionState = { status: "idle", message: "", email: "" }

/** A request that got no answer. "error", not "unavailable": the account itself is fine. */
export const unansweredCustomerAction = (message: string, form: FormData): CustomerActionState => ({ status: "error", message, email: String(form.get("email") ?? "") })

export function workspaceLabel(name?: string | null) { return name?.trim() || "Your workspace" }

/** Same-user SDK notifications revalidate without pretending the user signed out. */
export function isSameAccountAuthEvent(event: string, userId: string | undefined, account: AccountState) {
  return ["SIGNED_IN", "TOKEN_REFRESHED", "USER_UPDATED"].includes(event) &&
    account.status === "signed-in" && Boolean(userId) && userId === account.user.id
}

const ACCOUNT_AUTH_PATHS = new Set(["/sign-in", "/sign-up", "/forgot-password", "/account/update-password"])

/** Ordinary listing query changes do not change identity. Auth redirects can. */
export function accountRouteKey(pathname: string, query: string) {
  return ACCOUNT_AUTH_PATHS.has(pathname) && query ? `${pathname}?${query}` : pathname
}
export function accountNavigationRefresh(previous: string, next: string): "none" | "background" | "foreground" {
  if (previous === next) return "none"
  const from = previous.split("?")[0]
  const to = next.split("?")[0]
  return ACCOUNT_AUTH_PATHS.has(from) || ACCOUNT_AUTH_PATHS.has(to) ? "foreground" : "background"
}

/** Selection is a preference; only the live membership projection is authoritative. */
export function resolveWorkspace(workspaces: AccountWorkspace[], selected?: string) {
  return workspaces.find(workspace => workspace.id === selected) || workspaces.find(workspace => workspace.role === "owner") || workspaces[0]
}

/** Shown on signup and password recovery; enforced by passwordSchema and hosted Auth. */
export const PASSWORD_RULE = "Use at least 8 characters, with uppercase and lowercase letters and a number."
/** The same rule for a password input, so the page can say it before anything is sent. */
export const PASSWORD_PATTERN = "(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9]).{8,}"
