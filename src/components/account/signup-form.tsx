"use client"

// Built from shadcn signup-02; shares AuthShell with sign-in. See docs/authentication.md.
import Link from "next/link"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldSeparator } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { EMAIL_RULE, useFieldErrors } from "@/hooks/use-field-errors"
import { signUpCustomer } from "@/lib/auth/actions"
import { initialCustomerActionState, unansweredCustomerAction, PASSWORD_PATTERN, PASSWORD_RULE } from "@/lib/auth/account-state"
import { useAccountAction } from "@/lib/auth/use-account-action"
import { authPageHref } from "@/lib/auth/redirects"
import { SocialSignIn, useSocialSignIn } from "./social-sign-in"
import { callbackNotice } from "./auth-callback-notice"
import { AuthNotice, ConfirmationNotice, ContinueBrowsing, PasswordControl, WorkspaceRetry } from "./auth-controls"

export function SignupForm({ next, configured, error = "", reason = "" }: { next: string; configured: boolean; error?: string; reason?: string }) {
  const notice = callbackNotice(error, reason)
  const [state, action, pending] = useAccountAction(signUpCustomer, initialCustomerActionState, unansweredCustomerAction)
  const social = useSocialSignIn()
  const [editing, setEditing] = useState(false)
  const { errors, check, form } = useFieldErrors({ email: EMAIL_RULE, password: PASSWORD_RULE })
  const wrong = Object.keys(errors).length > 0
  const refused = state.status === "error" && !wrong
  const busy = pending || social.pending
  if (state.status === "confirmation" && !editing && !busy) return <ConfirmationNotice state={state} next={next} onEdit={() => setEditing(true)} />
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col items-center gap-1 text-center">
        <h1 className="text-xl font-semibold tracking-tight md:text-2xl">Create your account</h1>
        <p className="text-sm text-balance text-muted-foreground">Takes a minute. Complete your profile later.</p>
      </div>
      <FieldGroup>
        {!configured ? <AuthNotice state={{ status: "unavailable", email: "", message: "Account creation is temporarily unavailable. You can continue browsing." }} />
          : notice && !state.message && !social.pending ? <AuthNotice state={notice} id="callback-message" /> : null}
        <SocialSignIn social={social} next={next} mode="sign-up" disabled={busy || !configured} />
        <FieldSeparator className="*:data-[slot=field-separator-content]:bg-card max-sm:*:data-[slot=field-separator-content]:bg-background">or with email</FieldSeparator>
        <form {...form} action={action} onSubmit={(event) => { if (check(event)) setEditing(false) }} aria-busy={busy}>
          <input type="hidden" name="next" value={next} />
          <FieldGroup>
            {configured && !wrong ? <AuthNotice state={state} /> : null}
            <Field data-invalid={refused || Boolean(errors.email)}>
              <FieldLabel htmlFor="signup-email">Email</FieldLabel>
              <Input id="signup-email" className="bg-card" name="email" type="email" placeholder="you@example.com" autoComplete="email" defaultValue={state.email} required disabled={busy || !configured} aria-invalid={refused || Boolean(errors.email)} aria-describedby={errors.email ? "signup-email-error" : state.message ? "auth-message" : undefined} />
              {errors.email ? <FieldError id="signup-email-error">{errors.email}</FieldError> : null}
            </Field>
            <Field data-invalid={refused || Boolean(errors.password)}>
              <FieldLabel htmlFor="signup-password">Password</FieldLabel>
              <PasswordControl id="signup-password" autoComplete="new-password" pattern={PASSWORD_PATTERN} disabled={busy || !configured} invalid={refused || Boolean(errors.password)} describedBy="signup-password-note" />
              {errors.password ? <FieldError id="signup-password-note">{errors.password}</FieldError> : <FieldDescription id="signup-password-note">{PASSWORD_RULE}</FieldDescription>}
            </Field>
            <Field className="gap-2"><Button type="submit" disabled={busy || !configured}>{pending ? "Creating account…" : "Create account"}</Button></Field>
          </FieldGroup>
        </form>
        <FieldDescription className="text-center text-sm">Already have an account? <Link href={authPageHref("/sign-in", next)}>Sign in</Link></FieldDescription>
        <ContinueBrowsing next={next} />
      </FieldGroup>
      {state.status === "unavailable" && state.email ? <WorkspaceRetry next={next} /> : null}
    </div>
  )
}
