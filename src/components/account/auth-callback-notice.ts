import type { CustomerActionState } from "@/lib/auth/account-state"

// Messages for /sign-in and /sign-up ?error=…&reason=… set by the auth callbacks.
// `reason` only refines error=callback (see oauthFailureReason in lib/auth/flows.ts).
const messages: Record<string, string> = {
  expired: "This confirmation link has expired. Sign in or request another confirmation.",
  configuration: "Account access is temporarily unavailable. You can continue browsing.",
  workspace: "Your account is signed in, but your workspace could not be prepared. Retry account setup or continue browsing.",
  callback: "Sign-in didn’t finish. Try again, or choose another option.",
}

export function callbackNotice(error = "", reason = ""): CustomerActionState | null {
  if (error === "callback" && reason === "cancelled") return { status: "success", email: "", message: "Sign-in cancelled, try again." }
  if (error === "callback" && reason === "email") return { status: "error", email: "", message: "Your Facebook account didn’t share an email address. Sign in with Google or email instead, or add an email to Facebook and try again." }
  return messages[error] ? { status: "error", email: "", message: messages[error] } : null
}
