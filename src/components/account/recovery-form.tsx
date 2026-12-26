"use client"

import { useEffect } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { requestCustomerRecovery, updateRecoveryPassword } from "@/lib/auth/actions"
import { initialCustomerActionState, unansweredCustomerAction, PASSWORD_RULE } from "@/lib/auth/account-state"
import { useAccountAction } from "@/lib/auth/use-account-action"
import { authPageHref } from "@/lib/auth/redirects"
import { AuthNotice, ContinueBrowsing, PasswordControl } from "./auth-controls"
import { useAccount } from "./account-provider"

export function ForgotPasswordForm({ next, configured, expired }: { next: string; configured: boolean; expired: boolean }) {
  const [state, action, pending] = useAccountAction(requestCustomerRecovery, initialCustomerActionState, unansweredCustomerAction)
  return <div className="flex flex-col gap-5">
    <div className="flex flex-col items-center gap-1 text-center"><h1 className="text-xl font-semibold tracking-tight md:text-2xl">Reset your password</h1><p className="text-sm text-balance text-muted-foreground">We’ll email a link so you can choose a new password.</p></div>
    <div>
      <form action={action} aria-busy={pending}>
        <input type="hidden" name="next" value={next} />
        <FieldGroup>
          {!configured ? <AuthNotice state={{ status: "unavailable", message: "Password recovery is temporarily unavailable. You can continue browsing.", email: "" }} /> : null}
          {expired && !state.message ? <AuthNotice state={{ status: "error", message: "This recovery link has expired. Request a new one below.", email: "" }} /> : null}
          <AuthNotice state={state} />
          <Field><FieldLabel htmlFor="recovery-email">Email</FieldLabel><Input id="recovery-email" name="email" type="email" autoComplete="email" required disabled={pending || !configured} defaultValue={state.email} /></Field>
          <Button disabled={pending || !configured}>{pending ? "Sending…" : "Send reset link"}</Button>
          <Button asChild variant="ghost"><Link href={authPageHref("/sign-in", next)}>Back to sign in</Link></Button>
          <ContinueBrowsing next={next} />
        </FieldGroup>
      </form>
    </div>
  </div>
}

export function UpdatePasswordForm({ next }: { next: string }) {
  const [state, action, pending] = useAccountAction(updateRecoveryPassword, initialCustomerActionState, unansweredCustomerAction)
  const { refreshAccount } = useAccount()
  useEffect(() => { if (state.status === "success") refreshAccount() }, [state.status, refreshAccount])
  return <div className="flex flex-col gap-5">
    <div className="flex flex-col items-center gap-1 text-center"><h1 className="text-xl font-semibold tracking-tight md:text-2xl">Choose a new password</h1><p className="text-sm text-balance text-muted-foreground">{PASSWORD_RULE}</p></div>
    <div><form action={action} aria-busy={pending}><FieldGroup>
      <AuthNotice state={state} />
      {state.status !== "success" ? <><Field><FieldLabel htmlFor="new-password">New password</FieldLabel><PasswordControl id="new-password" autoComplete="new-password" minLength={8} disabled={pending} invalid={state.status === "error"} describedBy={state.message ? "auth-message" : undefined} /></Field><Button disabled={pending}>{pending ? "Updating password…" : "Update password"}</Button></> : null}
      <ContinueBrowsing next={next} />
    </FieldGroup></form></div>
  </div>
}
