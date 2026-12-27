"use client"

import { useEffect } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { EMAIL_RULE, useFieldErrors } from "@/hooks/use-field-errors"
import { requestCustomerRecovery, updateRecoveryPassword } from "@/lib/auth/actions"
import { initialCustomerActionState, unansweredCustomerAction, PASSWORD_PATTERN, PASSWORD_RULE } from "@/lib/auth/account-state"
import { useAccountAction } from "@/lib/auth/use-account-action"
import { authPageHref } from "@/lib/auth/redirects"
import { AuthNotice, ContinueBrowsing, PasswordControl } from "./auth-controls"
import { useAccount } from "./account-provider"

export function ForgotPasswordForm({ next, configured, expired }: { next: string; configured: boolean; expired: boolean }) {
  const [state, action, pending] = useAccountAction(requestCustomerRecovery, initialCustomerActionState, unansweredCustomerAction)
  const { errors, check, form } = useFieldErrors({ email: EMAIL_RULE })
  return <div className="flex flex-col gap-5">
    <div className="flex flex-col items-center gap-1 text-center"><h1 className="text-xl font-semibold tracking-tight md:text-2xl">Reset your password</h1><p className="text-sm text-balance text-muted-foreground">We’ll email a link so you can choose a new password.</p></div>
    <div>
      <form {...form} action={action} onSubmit={check} aria-busy={pending}>
        <input type="hidden" name="next" value={next} />
        <FieldGroup>
          {!configured ? <AuthNotice state={{ status: "unavailable", message: "Password recovery is temporarily unavailable. You can continue browsing.", email: "" }} /> : null}
          {expired && !state.message && !errors.email ? <AuthNotice state={{ status: "error", message: "This recovery link has expired. Request a new one below.", email: "" }} /> : null}
          {errors.email ? null : <AuthNotice state={state} />}
          <Field data-invalid={Boolean(errors.email)}><FieldLabel htmlFor="recovery-email">Email</FieldLabel><Input id="recovery-email" className="bg-card" name="email" type="email" autoComplete="email" placeholder="you@example.com" required disabled={pending || !configured} defaultValue={state.email} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "recovery-email-error" : undefined} />{errors.email ? <FieldError id="recovery-email-error">{errors.email}</FieldError> : null}</Field>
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
  const { errors, check, form } = useFieldErrors({ password: PASSWORD_RULE })
  const invalid = state.status === "error" || Boolean(errors.password)
  const { refreshAccount } = useAccount()
  useEffect(() => { if (state.status === "success") refreshAccount() }, [state.status, refreshAccount])
  return <div className="flex flex-col gap-5">
    <div className="flex flex-col items-center gap-1 text-center"><h1 className="text-xl font-semibold tracking-tight md:text-2xl">Choose a new password</h1><p className="text-sm text-balance text-muted-foreground">{PASSWORD_RULE}</p></div>
    <div><form {...form} action={action} onSubmit={check} aria-busy={pending}><FieldGroup>
      {errors.password ? null : <AuthNotice state={state} />}
      {state.status !== "success" ? <><Field data-invalid={invalid}><FieldLabel htmlFor="new-password">New password</FieldLabel><PasswordControl id="new-password" autoComplete="new-password" pattern={PASSWORD_PATTERN} disabled={pending} invalid={invalid} describedBy={errors.password ? "new-password-error" : state.message ? "auth-message" : undefined} />{errors.password ? <FieldError id="new-password-error">{errors.password}</FieldError> : null}</Field><Button disabled={pending}>{pending ? "Updating password…" : "Update password"}</Button></> : null}
      <ContinueBrowsing next={next} />
    </FieldGroup></form></div>
  </div>
}
